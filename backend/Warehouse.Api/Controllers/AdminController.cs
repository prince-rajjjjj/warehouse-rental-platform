using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Data;
using Warehouse.Api.Dtos;
using Warehouse.Api.Hubs;
using Warehouse.Api.Models;

namespace Warehouse.Api.Controllers;

[ApiController]
[Route("admin")]
[Authorize(Roles = "Admin")]
public class AdminController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IHubContext<BookingChatHub> _chatHub;

    public AdminController(AppDbContext db, IHubContext<BookingChatHub> chatHub)
    {
        _db = db;
        _chatHub = chatHub;
    }

    [HttpGet("warehouses/pending")]
    public async Task<ActionResult<List<AdminWarehouseDto>>> GetPending()
    {
        var now = DateTime.UtcNow;
        var items = await _db.WarehouseListings
            .AsNoTracking()
            .Where(w => w.Status == ListingStatus.Pending
                        || w.Images.Any(i => i.Status == ImageStatus.Pending)
                        || w.Documents.Any(d => d.Status == WarehouseDocumentStatus.Pending))
            .OrderBy(w => w.CreatedAt)
            .Select(w => new AdminWarehouseDto
            {
                Id = w.Id,
                Title = w.Title,
                Description = w.Description,
                City = w.City,
                State = w.State,
                PostalCode = w.PostalCode,
                Locality = w.Locality,
                Landmark = w.Landmark,
                Address = w.Address,
                Latitude = w.Latitude,
                Longitude = w.Longitude,
                SizeSqFt = w.SizeSqFt,
                PricePerMonth = w.PricePerMonth,
                Type = w.Type,
                Amenities = w.Amenities,
                Status = w.Status,
                IsFeatured = w.IsFeatured && (w.FeaturedUntil == null || w.FeaturedUntil > now),
                FeaturedUntil = w.FeaturedUntil,
                CreatedAt = w.CreatedAt,
                ImageUrls = w.Images
                    .Where(i => i.Status == ImageStatus.Approved)
                    .OrderByDescending(i => i.IsCover)
                    .ThenBy(i => i.DisplayOrder)
                    .ThenBy(i => i.Id)
                    .Select(i => i.Url).ToList(),
                PendingImages = w.Images
                    .Where(i => i.Status == ImageStatus.Pending)
                    .OrderByDescending(i => i.IsCover)
                    .ThenBy(i => i.DisplayOrder)
                    .ThenBy(i => i.Id)
                    .Select(i => new ImageDto
                    {
                        Id = i.Id,
                        Url = i.Url,
                        Status = "Pending",
                        DisplayOrder = i.DisplayOrder,
                        IsCover = i.IsCover
                    }).ToList(),
                PendingDocuments = w.Documents
                    .Where(d => d.Status == WarehouseDocumentStatus.Pending)
                    .OrderBy(d => d.Type)
                    .ThenByDescending(d => d.UploadedAt)
                    .Select(d => new WarehouseDocumentDto
                    {
                        Id = d.Id,
                        Type = d.Type,
                        TypeLabel = DocumentLabel(d.Type),
                        Title = d.Title,
                        OriginalFileName = d.OriginalFileName,
                        Url = d.Url,
                        Status = d.Status.ToString(),
                        ExpiresOn = d.ExpiresOn,
                        UploadedAt = d.UploadedAt,
                        IsExpired = d.ExpiresOn != null && d.ExpiresOn < DateOnly.FromDateTime(DateTime.UtcNow)
                    }).ToList(),
                ListingNeedsReview = w.Status == ListingStatus.Pending,
                OwnerName = w.Owner.Name,
                OwnerEmail = w.Owner.Email
            })
            .ToListAsync();

        return Ok(items);
    }

    [HttpGet("warehouses/approved")]
    public async Task<ActionResult<List<AdminWarehouseDto>>> GetApprovedWarehouses()
    {
        var now = DateTime.UtcNow;
        var items = await _db.WarehouseListings
            .AsNoTracking()
            .Where(w => w.Status == ListingStatus.Approved)
            .OrderByDescending(w => w.IsFeatured && (w.FeaturedUntil == null || w.FeaturedUntil > now))
            .ThenByDescending(w => w.CreatedAt)
            .Take(100)
            .Select(w => new AdminWarehouseDto
            {
                Id = w.Id,
                Title = w.Title,
                Description = w.Description,
                City = w.City,
                State = w.State,
                PostalCode = w.PostalCode,
                Locality = w.Locality,
                Landmark = w.Landmark,
                Address = w.Address,
                Latitude = w.Latitude,
                Longitude = w.Longitude,
                SizeSqFt = w.SizeSqFt,
                PricePerMonth = w.PricePerMonth,
                Type = w.Type,
                Amenities = w.Amenities,
                Status = w.Status,
                IsFeatured = w.IsFeatured && (w.FeaturedUntil == null || w.FeaturedUntil > now),
                FeaturedUntil = w.FeaturedUntil,
                CreatedAt = w.CreatedAt,
                ImageUrls = w.Images
                    .Where(i => i.Status == ImageStatus.Approved)
                    .OrderByDescending(i => i.IsCover)
                    .ThenBy(i => i.DisplayOrder)
                    .ThenBy(i => i.Id)
                    .Select(i => i.Url)
                    .ToList(),
                Images = w.Images
                    .OrderByDescending(i => i.IsCover)
                    .ThenBy(i => i.DisplayOrder)
                    .ThenBy(i => i.Id)
                    .Select(i => new ImageDto
                    {
                        Id = i.Id,
                        Url = i.Url,
                        Status = i.Status.ToString(),
                        DisplayOrder = i.DisplayOrder,
                        IsCover = i.IsCover
                    })
                    .ToList(),
                Documents = w.Documents
                    .OrderBy(d => d.Type)
                    .ThenByDescending(d => d.UploadedAt)
                    .Select(d => new WarehouseDocumentDto
                    {
                        Id = d.Id,
                        Type = d.Type,
                        TypeLabel = DocumentLabel(d.Type),
                        Title = d.Title,
                        OriginalFileName = d.OriginalFileName,
                        Url = d.Url,
                        Status = d.Status.ToString(),
                        ExpiresOn = d.ExpiresOn,
                        UploadedAt = d.UploadedAt,
                        IsExpired = d.ExpiresOn != null && d.ExpiresOn < DateOnly.FromDateTime(DateTime.UtcNow)
                    })
                    .ToList(),
                OwnerName = w.Owner.Name,
                OwnerEmail = w.Owner.Email
            })
            .ToListAsync();

        return Ok(items);
    }

    [HttpPost("warehouses/{id:int}/feature")]
    public async Task<IActionResult> FeatureWarehouse(int id, FeatureWarehouseRequest req)
    {
        var w = await _db.WarehouseListings.FirstOrDefaultAsync(x => x.Id == id);
        if (w is null) return NotFound();

        if (w.Status != ListingStatus.Approved)
            return Conflict(new { message = "Only approved warehouses can be featured." });

        w.IsFeatured = true;
        w.FeaturedUntil = DateTime.UtcNow.AddDays(req.Days);
        await _db.SaveChangesAsync();

        return NoContent();
    }

    [HttpPost("warehouses/{id:int}/unfeature")]
    public async Task<IActionResult> UnfeatureWarehouse(int id)
    {
        var w = await _db.WarehouseListings.FirstOrDefaultAsync(x => x.Id == id);
        if (w is null) return NotFound();

        w.IsFeatured = false;
        w.FeaturedUntil = null;
        await _db.SaveChangesAsync();

        return NoContent();
    }

    [HttpGet("coupons")]
    public async Task<ActionResult<List<AdminCouponDto>>> GetCoupons()
    {
        var coupons = await _db.Coupons
            .AsNoTracking()
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => new AdminCouponDto
            {
                Id = c.Id,
                Code = c.Code,
                Description = c.Description,
                DiscountType = c.DiscountType,
                Value = c.Value,
                MinBookingAmount = c.MinBookingAmount,
                MaxUses = c.MaxUses,
                MaxUsesPerUser = c.MaxUsesPerUser,
                ValidFrom = c.ValidFrom,
                ValidUntil = c.ValidUntil,
                IsActive = c.IsActive,
                UsedCount = c.Bookings.Count(b =>
                    b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.Completed),
                DiscountGiven = c.Bookings
                    .Where(b => b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.Completed)
                    .Sum(b => (decimal?)b.DiscountAmount) ?? 0m,
                CreatedAt = c.CreatedAt
            })
            .ToListAsync();

        return Ok(coupons);
    }

    [HttpPost("coupons")]
    public async Task<ActionResult<AdminCouponDto>> CreateCoupon(AdminCouponRequest req)
    {
        var normalized = NormalizeCouponCode(req.Code);
        if (normalized is null)
            return BadRequest(new { message = "Coupon code is required." });

        if (req.DiscountType == CouponDiscountType.Percentage && req.Value > 100)
            return BadRequest(new { message = "Percentage discounts cannot be more than 100%." });

        if (req.ValidFrom is not null && req.ValidUntil is not null && req.ValidUntil <= req.ValidFrom)
            return BadRequest(new { message = "Coupon end date must be after the start date." });

        var exists = await _db.Coupons.AnyAsync(c => c.Code == normalized);
        if (exists) return Conflict(new { message = "A coupon with this code already exists." });

        var coupon = new Coupon();
        ApplyCouponRequest(coupon, req, normalized);

        _db.Coupons.Add(coupon);
        await _db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetCoupons), new { id = coupon.Id }, ToCouponDto(coupon));
    }

    [HttpPut("coupons/{id:int}")]
    public async Task<ActionResult<AdminCouponDto>> UpdateCoupon(int id, AdminCouponRequest req)
    {
        var normalized = NormalizeCouponCode(req.Code);
        if (normalized is null)
            return BadRequest(new { message = "Coupon code is required." });

        if (req.DiscountType == CouponDiscountType.Percentage && req.Value > 100)
            return BadRequest(new { message = "Percentage discounts cannot be more than 100%." });

        if (req.ValidFrom is not null && req.ValidUntil is not null && req.ValidUntil <= req.ValidFrom)
            return BadRequest(new { message = "Coupon end date must be after the start date." });

        var coupon = await _db.Coupons.FirstOrDefaultAsync(c => c.Id == id);
        if (coupon is null) return NotFound();

        var exists = await _db.Coupons.AnyAsync(c => c.Id != id && c.Code == normalized);
        if (exists) return Conflict(new { message = "A coupon with this code already exists." });

        ApplyCouponRequest(coupon, req, normalized);
        await _db.SaveChangesAsync();

        return Ok(ToCouponDto(coupon));
    }

    [HttpPut("coupons/{id:int}/active")]
    public async Task<IActionResult> SetCouponActive(int id, CouponActiveRequest req)
    {
        var coupon = await _db.Coupons.FirstOrDefaultAsync(c => c.Id == id);
        if (coupon is null) return NotFound();

        coupon.IsActive = req.IsActive;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPost("warehouses/{id:int}/approve")]
    public Task<IActionResult> Approve(int id) => Decide(id, approve: true);

    [HttpPost("warehouses/{id:int}/reject")]
    public Task<IActionResult> Reject(int id) => Decide(id, approve: false);

    [HttpPost("images/{imageId:int}/reject")]
    public async Task<IActionResult> RejectImage(int imageId)
    {
        var img = await _db.WarehouseImages.FirstOrDefaultAsync(i => i.Id == imageId);
        if (img is null) return NotFound();

        if (img.Status != ImageStatus.Pending)
            return Conflict(new { message = "This photo is not waiting for review." });

        img.Status = ImageStatus.Rejected;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPost("documents/{documentId:int}/approve")]
    public async Task<IActionResult> ApproveDocument(int documentId)
    {
        var document = await _db.WarehouseDocuments.FirstOrDefaultAsync(d => d.Id == documentId);
        if (document is null) return NotFound();

        if (document.Status != WarehouseDocumentStatus.Pending)
            return Conflict(new { message = "This document is not waiting for review." });

        document.Status = WarehouseDocumentStatus.Approved;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPost("documents/{documentId:int}/reject")]
    public async Task<IActionResult> RejectDocument(int documentId)
    {
        var document = await _db.WarehouseDocuments.FirstOrDefaultAsync(d => d.Id == documentId);
        if (document is null) return NotFound();

        if (document.Status != WarehouseDocumentStatus.Pending)
            return Conflict(new { message = "This document is not waiting for review." });

        document.Status = WarehouseDocumentStatus.Rejected;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("users")]
    public async Task<ActionResult<List<AdminUserDto>>> GetUsers()
    {
        var users = await _db.Users
            .AsNoTracking()
            .OrderByDescending(u => u.CreatedAt)
            .Select(u => new AdminUserDto
            {
                Id = u.Id,
                Name = u.Name,
                Email = u.Email,
                Role = u.Role,
                IsBlocked = u.IsBlocked,
                CreatedAt = u.CreatedAt
            })
            .ToListAsync();

        return Ok(users);
    }

    [HttpGet("chat/reports")]
    public async Task<ActionResult<List<AdminChatReportDto>>> GetChatReports([FromQuery] bool includeReviewed = false)
    {
        var reports = await _db.BookingMessages
            .AsNoTracking()
            .Where(m => m.IsReported && (includeReviewed || m.ReviewedAt == null))
            .OrderByDescending(m => m.ReportedAt ?? m.CreatedAt)
            .Select(m => new AdminChatReportDto
            {
                MessageId = m.Id,
                BookingId = m.BookingId,
                WarehouseTitle = m.Booking.WarehouseListing.Title,
                WarehouseCity = m.Booking.WarehouseListing.City,
                SenderId = m.SenderId,
                SenderName = m.Sender.Name,
                SenderRole = m.Sender.Role.ToString(),
                ReportedById = m.ReportedById,
                ReportedByName = m.ReportedBy == null ? null : m.ReportedBy.Name,
                ReportReason = m.ReportReason,
                ReportedAt = m.ReportedAt,
                Message = m.Message,
                CreatedAt = m.CreatedAt,
                IsHidden = m.IsHidden,
                HiddenAt = m.HiddenAt,
                ReviewedAt = m.ReviewedAt,
                ModerationNote = m.ModerationNote,
                IsAutoFlagged = m.IsAutoFlagged,
                ChatFrozen = m.Booking.IsChatFrozen,
                ChatFreezeReason = m.Booking.ChatFreezeReason
            })
            .ToListAsync();

        return Ok(reports);
    }

    [HttpPost("chat/messages/{messageId:int}/moderate")]
    public async Task<ActionResult<AdminChatReportDto>> ModerateChatMessage(
        int messageId,
        ModerateBookingMessageRequest req)
    {
        var adminId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var message = await _db.BookingMessages
            .Include(m => m.Booking)
                .ThenInclude(b => b.WarehouseListing)
            .Include(m => m.Sender)
            .Include(m => m.ReportedBy)
            .FirstOrDefaultAsync(m => m.Id == messageId);

        if (message is null) return NotFound();
        if (!message.IsReported)
            return BadRequest(new { message = "Only reported messages can be moderated." });

        var now = DateTime.UtcNow;
        message.ReviewedAt = now;
        message.ReviewedById = adminId;
        message.ModerationNote = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim();

        if (req.Hide)
        {
            message.IsHidden = true;
            message.HiddenAt ??= now;
            message.HiddenById ??= adminId;
        }

        await _db.SaveChangesAsync();

        await _chatHub.Clients
            .Group(BookingChatHub.GroupName(message.BookingId))
            .SendAsync("ReceiveBookingMessageModerated", new BookingMessageModeratedDto
            {
                Id = message.Id,
                BookingId = message.BookingId,
                Message = message.IsHidden ? "Message removed by admin" : message.Message,
                IsHidden = message.IsHidden,
                IsReported = message.IsReported
            });

        return Ok(new AdminChatReportDto
        {
            MessageId = message.Id,
            BookingId = message.BookingId,
            WarehouseTitle = message.Booking.WarehouseListing.Title,
            WarehouseCity = message.Booking.WarehouseListing.City,
            SenderId = message.SenderId,
            SenderName = message.Sender.Name,
            SenderRole = message.Sender.Role.ToString(),
            ReportedById = message.ReportedById,
            ReportedByName = message.ReportedBy?.Name,
            ReportReason = message.ReportReason,
            ReportedAt = message.ReportedAt,
            Message = message.Message,
            CreatedAt = message.CreatedAt,
            IsHidden = message.IsHidden,
            HiddenAt = message.HiddenAt,
            ReviewedAt = message.ReviewedAt,
            ModerationNote = message.ModerationNote,
            IsAutoFlagged = message.IsAutoFlagged,
            ChatFrozen = message.Booking.IsChatFrozen,
            ChatFreezeReason = message.Booking.ChatFreezeReason
        });
    }

    [HttpPost("chat/bookings/{bookingId:int}/freeze")]
    public async Task<ActionResult<BookingChatFrozenDto>> FreezeChat(
        int bookingId,
        FreezeBookingChatRequest req)
    {
        var adminId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var booking = await _db.Bookings.FirstOrDefaultAsync(b => b.Id == bookingId);
        if (booking is null) return NotFound();

        booking.IsChatFrozen = true;
        booking.ChatFrozenAt ??= DateTime.UtcNow;
        booking.ChatFrozenById ??= adminId;
        booking.ChatFreezeReason = string.IsNullOrWhiteSpace(req.Reason) ? null : req.Reason.Trim();

        await _db.SaveChangesAsync();

        var dto = new BookingChatFrozenDto
        {
            BookingId = booking.Id,
            IsFrozen = true,
            Reason = booking.ChatFreezeReason
        };

        await _chatHub.Clients
            .Group(BookingChatHub.GroupName(booking.Id))
            .SendAsync("ReceiveBookingChatFrozen", dto);

        return Ok(dto);
    }

    [HttpPost("chat/bookings/{bookingId:int}/unfreeze")]
    public async Task<ActionResult<BookingChatFrozenDto>> UnfreezeChat(int bookingId)
    {
        var booking = await _db.Bookings.FirstOrDefaultAsync(b => b.Id == bookingId);
        if (booking is null) return NotFound();

        booking.IsChatFrozen = false;
        booking.ChatFrozenAt = null;
        booking.ChatFrozenById = null;
        booking.ChatFreezeReason = null;

        await _db.SaveChangesAsync();

        var dto = new BookingChatFrozenDto
        {
            BookingId = booking.Id,
            IsFrozen = false
        };

        await _chatHub.Clients
            .Group(BookingChatHub.GroupName(booking.Id))
            .SendAsync("ReceiveBookingChatFrozen", dto);

        return Ok(dto);
    }

    [HttpPut("users/{id:int}/block")]
    public async Task<IActionResult> Block(int id, BlockRequest req)
    {
        var currentId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        if (id == currentId)
            return BadRequest(new { message = "You can't block yourself." });

        var user = await _db.Users.FindAsync(id);
        if (user is null) return NotFound();

        if (user.Role == UserRole.Admin)
            return BadRequest(new { message = "Admin accounts can't be blocked." });

        user.IsBlocked = req.IsBlocked;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("stats")]
    public async Task<ActionResult<AdminStatsDto>> Stats()
    {
        var stats = new AdminStatsDto
        {
            TotalUsers = await _db.Users.CountAsync(),
            Owners = await _db.Users.CountAsync(u => u.Role == UserRole.Owner),
            Renters = await _db.Users.CountAsync(u => u.Role == UserRole.Renter),
            PendingListings = await _db.WarehouseListings.CountAsync(w => w.Status == ListingStatus.Pending),
            ApprovedListings = await _db.WarehouseListings.CountAsync(w => w.Status == ListingStatus.Approved),
            RejectedListings = await _db.WarehouseListings.CountAsync(w => w.Status == ListingStatus.Rejected),
            TotalBookings = await _db.Bookings.CountAsync(),
            ConfirmedBookings = await _db.Bookings.CountAsync(b => b.Status == BookingStatus.Confirmed),
            ConfirmedAmount = await _db.Bookings
            .Where(b => b.Status == BookingStatus.Confirmed)
            .SumAsync(b => (decimal?)b.TotalAmount) ?? 0m
        };
        return Ok(stats);
    }

    private async Task<IActionResult> Decide(int id, bool approve)
    {
        var w = await _db.WarehouseListings
            .Include(x => x.Images)
            .Include(x => x.Documents)
            .FirstOrDefaultAsync(x => x.Id == id);

        if (w is null) return NotFound();

        var pendingImages = w.Images.Where(i => i.Status == ImageStatus.Pending).ToList();
        var pendingDocuments = w.Documents.Where(d => d.Status == WarehouseDocumentStatus.Pending).ToList();

        if (w.Status != ListingStatus.Pending && pendingImages.Count == 0 && pendingDocuments.Count == 0)
            return Conflict(new { message = "There is nothing to review for this warehouse." });

        // The decision covers every photo waiting for review.
        foreach (var img in pendingImages)
            img.Status = approve ? ImageStatus.Approved : ImageStatus.Rejected;

        foreach (var doc in pendingDocuments)
            doc.Status = approve ? WarehouseDocumentStatus.Approved : WarehouseDocumentStatus.Rejected;

        // The listing itself changes only if the listing was waiting for review.
        if (w.Status == ListingStatus.Pending)
            w.Status = approve ? ListingStatus.Approved : ListingStatus.Rejected;

        await _db.SaveChangesAsync();
        return Ok(new { id = w.Id, status = w.Status.ToString() });
    }

    private static string DocumentLabel(WarehouseDocumentType type) => type switch
    {
        WarehouseDocumentType.OwnershipProof => "Ownership proof",
        WarehouseDocumentType.FireSafetyCertificate => "Fire safety certificate",
        WarehouseDocumentType.Insurance => "Insurance",
        WarehouseDocumentType.BusinessRegistration => "Business registration",
        _ => "Other compliance"
    };

    private static void ApplyCouponRequest(Coupon coupon, AdminCouponRequest req, string normalizedCode)
    {
        coupon.Code = normalizedCode;
        coupon.Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim();
        coupon.DiscountType = req.DiscountType;
        coupon.Value = req.Value;
        coupon.MinBookingAmount = req.MinBookingAmount;
        coupon.MaxUses = req.MaxUses;
        coupon.MaxUsesPerUser = req.MaxUsesPerUser;
        coupon.ValidFrom = req.ValidFrom;
        coupon.ValidUntil = req.ValidUntil;
        coupon.IsActive = req.IsActive;
    }

    private static AdminCouponDto ToCouponDto(Coupon coupon) => new()
    {
        Id = coupon.Id,
        Code = coupon.Code,
        Description = coupon.Description,
        DiscountType = coupon.DiscountType,
        Value = coupon.Value,
        MinBookingAmount = coupon.MinBookingAmount,
        MaxUses = coupon.MaxUses,
        MaxUsesPerUser = coupon.MaxUsesPerUser,
        ValidFrom = coupon.ValidFrom,
        ValidUntil = coupon.ValidUntil,
        IsActive = coupon.IsActive,
        CreatedAt = coupon.CreatedAt
    };

    private static string? NormalizeCouponCode(string? code)
    {
        var trimmed = code?.Trim();
        return string.IsNullOrWhiteSpace(trimmed) ? null : trimmed.ToUpperInvariant();
    }
}
