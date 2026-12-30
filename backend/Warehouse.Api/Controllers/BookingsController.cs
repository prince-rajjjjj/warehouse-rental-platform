using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Data;
using Warehouse.Api.Dtos;
using Warehouse.Api.Models;
using Warehouse.Api.Services;

namespace Warehouse.Api.Controllers;

[ApiController]
[Route("bookings")]
[Authorize]
public class BookingsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly BookingService _bookings;
    private readonly BookingLifecycleService _lifecycle;

    public BookingsController(AppDbContext db, BookingService bookings, BookingLifecycleService lifecycle)
    {
        _db = db;
        _bookings = bookings;
        _lifecycle = lifecycle;
    }

    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpPost]
    [Authorize(Roles = "Renter")]
    public async Task<ActionResult<BookingDto>> Create(CreateBookingRequest req)
    {
        var result = await _bookings.CreateAsync(
            CurrentUserId,
            req.WarehouseId,
            req.StartDate,
            req.EndDate,
            req.CouponCode);

        if (result.Booking is null)
            return StatusCode(result.StatusCode, new { message = result.Error });

        var booking = await _db.Bookings
            .AsNoTracking()
            .Include(b => b.WarehouseListing)
                .ThenInclude(w => w.Owner)
            .Include(b => b.Review)
            .Include(b => b.Renter)
            .Include(b => b.Messages)
            .FirstAsync(b => b.Id == result.Booking.Id);

        return CreatedAtAction(nameof(GetOne), new { id = booking.Id }, ToDto(booking, CurrentUserId));
    }

    [HttpPost("coupon-preview")]
    [Authorize(Roles = "Renter")]
    public async Task<ActionResult<CouponPreviewDto>> PreviewCoupon(CouponPreviewRequest req)
    {
        var quote = await _bookings.PreviewCouponAsync(
            CurrentUserId,
            req.WarehouseId,
            req.StartDate,
            req.EndDate,
            req.CouponCode);

        return quote is null
            ? BadRequest(new { message = "This coupon can't be applied to these dates." })
            : Ok(quote);
    }

    [HttpGet("my")]
    [Authorize(Roles = "Renter")]
    public async Task<ActionResult<List<BookingDto>>> GetMine()
    {
        await _lifecycle.ApplyAsync(DateTime.UtcNow, HttpContext.RequestAborted);

        var items = await _db.Bookings
            .AsNoTracking()
            .Include(b => b.WarehouseListing)
                .ThenInclude(w => w.Owner)
            .Include(b => b.Review)
            .Include(b => b.Renter)
            .Include(b => b.Messages)
            .Where(b => b.RenterId == CurrentUserId)
            .OrderByDescending(b => b.CreatedAt)
            .ToListAsync();

        return Ok(items.Select(b => ToDto(b, CurrentUserId)).ToList());
    }

    [HttpGet("/owner/bookings")]
    [Authorize(Roles = "Owner")]
    public async Task<ActionResult<List<BookingDto>>> GetForOwner()
    {
        await _lifecycle.ApplyAsync(DateTime.UtcNow, HttpContext.RequestAborted);

        var items = await _db.Bookings
            .AsNoTracking()
            .Include(b => b.WarehouseListing)
                .ThenInclude(w => w.Owner)
            .Include(b => b.Review)
            .Include(b => b.Renter)
            .Include(b => b.Messages)
            .Where(b => b.WarehouseListing.OwnerId == CurrentUserId)
            .OrderByDescending(b => b.CreatedAt)
            .ToListAsync();

        return Ok(items.Select(b => ToDto(b, CurrentUserId)).ToList());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<BookingDto>> GetOne(int id)
    {
        await _lifecycle.ApplyAsync(DateTime.UtcNow, HttpContext.RequestAborted);

        var b = await _db.Bookings
            .AsNoTracking()
            .Include(x => x.WarehouseListing)
                .ThenInclude(w => w.Owner)
            .Include(x => x.Review)
            .Include(x => x.Renter)
            .Include(x => x.Messages)
            .FirstOrDefaultAsync(x => x.Id == id);

        if (b is null) return NotFound();

        var allowed = b.RenterId == CurrentUserId
                      || b.WarehouseListing.OwnerId == CurrentUserId
                      || User.IsInRole("Admin");

        // Same answer as "doesn't exist", so ids can't be probed.
        return allowed ? Ok(ToDto(b, CurrentUserId)) : NotFound();
    }

    [HttpPost("{id:int}/cancel")]
    [Authorize(Roles = "Renter")]
    public async Task<IActionResult> Cancel(int id)
    {
        var b = await _db.Bookings.FirstOrDefaultAsync(x => x.Id == id && x.RenterId == CurrentUserId);
        if (b is null) return NotFound();

        if (b.Status != BookingStatus.PendingPayment)
            return Conflict(new { message = "Only bookings that are waiting for payment can be cancelled." });

        b.Status = BookingStatus.Cancelled;
        b.HoldExpiresAt = null;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPost("{id:int}/review")]
    [Authorize(Roles = "Renter")]
    public async Task<IActionResult> AddReview(int id, ReviewRequest req)
    {
        await _lifecycle.ApplyAsync(DateTime.UtcNow, HttpContext.RequestAborted);

        var b = await _db.Bookings
            .Include(x => x.Review)
            .FirstOrDefaultAsync(x => x.Id == id && x.RenterId == CurrentUserId);

        if (b is null) return NotFound();

        if (b.Status != BookingStatus.Confirmed && b.Status != BookingStatus.Completed)
            return Conflict(new { message = "Only paid bookings can be reviewed." });

        // Stricter option: compare with b.EndDate to allow reviews only after the rental is over.
        if (b.StartDate > DateOnly.FromDateTime(DateTime.UtcNow))
            return Conflict(new { message = "You can review a warehouse after your rental has started." });

        if (b.Review is not null)
            return Conflict(new { message = "You have already reviewed this booking." });

        _db.Reviews.Add(new Review
        {
            BookingId = b.Id,
            WarehouseListingId = b.WarehouseListingId,
            RenterId = CurrentUserId,
            Rating = req.Rating,
            Comment = string.IsNullOrWhiteSpace(req.Comment) ? null : req.Comment.Trim()
        });

        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            // Two requests at the same moment: the unique index on BookingId lets only one win.
            return Conflict(new { message = "You have already reviewed this booking." });
        }

        return NoContent();
    }

    [HttpPut("{id:int}/review/reply")]
    [Authorize(Roles = "Owner")]
    public async Task<IActionResult> ReplyToReview(int id, OwnerReviewReplyRequest req)
    {
        var review = await _db.Reviews
            .Include(r => r.Booking)
                .ThenInclude(b => b.WarehouseListing)
            .FirstOrDefaultAsync(r => r.BookingId == id);

        if (review is null) return NotFound();
        if (review.Booking.WarehouseListing.OwnerId != CurrentUserId) return NotFound();

        var reply = string.IsNullOrWhiteSpace(req.Reply) ? null : req.Reply.Trim();
        review.OwnerReply = reply;
        review.OwnerReplyAt = reply is null ? null : DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return NoContent();
    }

    private static BookingDto ToDto(Booking b, int currentUserId)
    {
        var paid = b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.Completed;
        var expired = b.Status == BookingStatus.PendingPayment
                      && b.HoldExpiresAt is not null
                      && b.HoldExpiresAt <= DateTime.UtcNow;

        var gross = b.GrossAmount > 0 ? b.GrossAmount : b.TotalAmount;
        var platformFee = b.PlatformFeeAmount > 0 ? b.PlatformFeeAmount : Math.Round(gross * BookingService.PlatformCommissionRate, 2, MidpointRounding.AwayFromZero);
        var ownerPayout = b.OwnerPayoutAmount > 0 ? b.OwnerPayoutAmount : Math.Round(gross - platformFee, 2, MidpointRounding.AwayFromZero);
        var platformNet = b.PlatformNetAmount > 0 ? b.PlatformNetAmount : Math.Round(platformFee - b.DiscountAmount, 2, MidpointRounding.AwayFromZero);

        return new BookingDto
        {
            Id = b.Id,
            ReceiptNumber = $"GH-REC-{b.CreatedAt:yyyyMMdd}-{b.Id:D6}",
            WarehouseId = b.WarehouseListingId,
            WarehouseTitle = b.WarehouseListing.Title,
            WarehouseCity = b.WarehouseListing.City,
            RenterId = b.RenterId,
            RenterName = b.Renter?.Name,
            RenterEmail = paid ? b.Renter?.Email : null,
            RenterPhone = paid ? b.Renter?.Phone : null,
            OwnerId = b.WarehouseListing.OwnerId,
            OwnerName = b.WarehouseListing.Owner?.Name,
            CanReview = paid
                && b.StartDate <= DateOnly.FromDateTime(DateTime.UtcNow)
                && b.Review is null,
            ReviewRating = b.Review?.Rating,
            ReviewComment = b.Review?.Comment,
            ReviewCreatedAt = b.Review?.CreatedAt,
            ReviewOwnerReply = b.Review?.OwnerReply,
            ReviewOwnerReplyAt = b.Review?.OwnerReplyAt,
            StartDate = b.StartDate,
            EndDate = b.EndDate,
            Days = BookingRules.Days(b.StartDate, b.EndDate),
            GrossAmount = gross,
            PlatformFeeAmount = platformFee,
            DiscountAmount = b.DiscountAmount,
            OwnerPayoutAmount = ownerPayout,
            PlatformNetAmount = platformNet,
            CouponCode = b.CouponCode,
            TotalAmount = b.TotalAmount,
            Status = expired ? "Expired" : b.Status.ToString(),
            HoldExpiresAt = b.HoldExpiresAt,
            CreatedAt = b.CreatedAt,
            UnreadMessageCount = b.Messages.Count(m => m.SenderId != currentUserId && m.ReadAt is null),
            ChatFrozen = b.IsChatFrozen,
            ChatFreezeReason = b.ChatFreezeReason
        };
    }
}
