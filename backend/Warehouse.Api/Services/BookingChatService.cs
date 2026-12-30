using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Data;
using Warehouse.Api.Dtos;
using Warehouse.Api.Models;

namespace Warehouse.Api.Services;

public record BookingChatParticipant(int BookingId, int RenterId, int OwnerId, bool IsChatFrozen);

public class BookingChatService
{
    private readonly AppDbContext _db;

    public BookingChatService(AppDbContext db) => _db = db;

    public async Task<BookingChatParticipant?> GetParticipantAsync(
        int bookingId,
        int userId,
        CancellationToken cancellationToken = default)
    {
        var booking = await _db.Bookings
            .AsNoTracking()
            .Where(b => b.Id == bookingId)
            .Select(b => new BookingChatParticipant(
                b.Id,
                b.RenterId,
                b.WarehouseListing.OwnerId,
                b.IsChatFrozen))
            .FirstOrDefaultAsync(cancellationToken);

        if (booking is null) return null;
        return booking.RenterId == userId || booking.OwnerId == userId ? booking : null;
    }

    public async Task<List<BookingChatMessageDto>?> GetMessagesAsync(
        int bookingId,
        int userId,
        CancellationToken cancellationToken = default)
    {
        if (await GetParticipantAsync(bookingId, userId, cancellationToken) is null)
            return null;

        var rows = await _db.BookingMessages
            .AsNoTracking()
            .Where(m => m.BookingId == bookingId)
            .OrderBy(m => m.CreatedAt)
            .ThenBy(m => m.Id)
            .Select(m => new
            {
                m.Id,
                m.BookingId,
                m.SenderId,
                SenderName = m.Sender.Name,
                m.Sender.Role,
                m.Message,
                m.CreatedAt,
                m.DeliveredAt,
                m.ReadAt,
                m.IsHidden,
                m.IsReported
            })
            .ToListAsync(cancellationToken);

        return rows.Select(r => new BookingChatMessageDto
        {
            Id = r.Id,
            BookingId = r.BookingId,
            SenderId = r.SenderId,
            SenderName = r.SenderName,
            SenderRole = r.Role.ToString(),
            Message = r.IsHidden ? "Message removed by admin" : r.Message,
            CreatedAt = r.CreatedAt,
            DeliveredAt = r.DeliveredAt,
            ReadAt = r.ReadAt,
            IsHidden = r.IsHidden,
            IsReported = r.IsReported
        }).ToList();
    }

    public async Task<BookingChatMessageDto?> SaveMessageAsync(
        int bookingId,
        int senderId,
        string message,
        CancellationToken cancellationToken = default)
    {
        var participant = await GetParticipantAsync(bookingId, senderId, cancellationToken);
        if (participant is null)
            return null;
        if (participant.IsChatFrozen)
            throw new InvalidOperationException("This chat is frozen by admin.");

        var clean = message.Trim();
        if (clean.Length == 0)
            throw new ArgumentException("Message is required.", nameof(message));
        if (clean.Length > 2000)
            throw new ArgumentException("Message must be 2000 characters or less.", nameof(message));

        var flaggedReason = DetectAutoFlag(clean);
        var now = DateTime.UtcNow;
        var entity = new BookingMessage
        {
            BookingId = bookingId,
            SenderId = senderId,
            Message = clean,
            DeliveredAt = now,
            IsReported = flaggedReason is not null,
            IsAutoFlagged = flaggedReason is not null,
            ReportedAt = flaggedReason is null ? null : now,
            ReportReason = flaggedReason is null ? null : $"Auto flagged: {flaggedReason}"
        };

        _db.BookingMessages.Add(entity);
        await _db.SaveChangesAsync(cancellationToken);

        var saved = await _db.BookingMessages
            .AsNoTracking()
            .Where(m => m.Id == entity.Id)
            .Select(m => new
            {
                m.Id,
                m.BookingId,
                m.SenderId,
                SenderName = m.Sender.Name,
                m.Sender.Role,
                m.Message,
                m.CreatedAt,
                m.DeliveredAt,
                m.ReadAt,
                m.IsHidden,
                m.IsReported,
                m.IsAutoFlagged
            })
            .FirstAsync(cancellationToken);

        return new BookingChatMessageDto
        {
            Id = saved.Id,
            BookingId = saved.BookingId,
            SenderId = saved.SenderId,
            SenderName = saved.SenderName,
            SenderRole = saved.Role.ToString(),
            Message = saved.IsHidden ? "Message removed by admin" : saved.Message,
            CreatedAt = saved.CreatedAt,
            DeliveredAt = saved.DeliveredAt,
            ReadAt = saved.ReadAt,
            IsHidden = saved.IsHidden,
            IsReported = saved.IsReported
        };
    }

    public async Task<bool?> ReportMessageAsync(
        int bookingId,
        int messageId,
        int reporterId,
        string? reason,
        CancellationToken cancellationToken = default)
    {
        if (await GetParticipantAsync(bookingId, reporterId, cancellationToken) is null)
            return null;

        var message = await _db.BookingMessages
            .FirstOrDefaultAsync(m => m.Id == messageId && m.BookingId == bookingId, cancellationToken);

        if (message is null) return null;
        if (message.SenderId == reporterId)
            throw new InvalidOperationException("You can't report your own message.");

        message.IsReported = true;
        message.IsAutoFlagged = false;
        message.ReportedById = reporterId;
        message.ReportedAt = DateTime.UtcNow;
        message.ReportReason = string.IsNullOrWhiteSpace(reason)
            ? null
            : reason.Trim()[..Math.Min(reason.Trim().Length, 500)];

        await _db.SaveChangesAsync(cancellationToken);
        return true;
    }

    private static string? DetectAutoFlag(string message)
    {
        var text = message.ToLowerInvariant();
        string[] paymentSignals =
        [
            "pay outside",
            "outside app",
            "direct payment",
            "cash payment",
            "google pay",
            "gpay",
            "phonepe",
            "paytm",
            "upi",
            "bank transfer"
        ];

        if (paymentSignals.Any(text.Contains))
            return "possible outside-platform payment";

        if (System.Text.RegularExpressions.Regex.IsMatch(text, @"\b[\w.+-]+@[\w-]+\.[\w.-]+\b"))
            return "email shared in chat";

        if (System.Text.RegularExpressions.Regex.IsMatch(text, @"(\+91[\s-]?)?[6-9]\d{9}\b"))
            return "phone number shared in chat";

        if (System.Text.RegularExpressions.Regex.IsMatch(text, @"\b[\w.-]+@[a-z]{2,}\b"))
            return "UPI ID shared in chat";

        string[] abuseSignals = ["scam", "fraud", "abuse", "threat"];
        if (abuseSignals.Any(text.Contains))
            return "suspicious or abusive wording";

        return null;
    }

    public async Task<BookingMessagesReadDto?> MarkReadAsync(
        int bookingId,
        int readerId,
        CancellationToken cancellationToken = default)
    {
        if (await GetParticipantAsync(bookingId, readerId, cancellationToken) is null)
            return null;

        var messages = await _db.BookingMessages
            .Where(m => m.BookingId == bookingId && m.SenderId != readerId && m.ReadAt == null)
            .OrderBy(m => m.CreatedAt)
            .ToListAsync(cancellationToken);

        if (messages.Count == 0)
            return new BookingMessagesReadDto { BookingId = bookingId };

        var readAt = DateTime.UtcNow;
        foreach (var message in messages)
        {
            message.ReadAt = readAt;
            message.DeliveredAt ??= readAt;
        }

        await _db.SaveChangesAsync(cancellationToken);

        return new BookingMessagesReadDto
        {
            BookingId = bookingId,
            MessageIds = messages.Select(m => m.Id).ToList(),
            ReadAt = readAt
        };
    }
}
