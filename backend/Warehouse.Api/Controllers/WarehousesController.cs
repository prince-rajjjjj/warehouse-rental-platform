using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Data;
using Warehouse.Api.Dtos;
using Warehouse.Api.Models;

namespace Warehouse.Api.Controllers;

[ApiController]
[Route("warehouses")]
public class WarehousesController : ControllerBase
{
    private readonly AppDbContext _db;

    public WarehousesController(AppDbContext db) => _db = db;

    private int? CurrentUserId =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    private bool IsRenter => User.IsInRole(UserRole.Renter.ToString());

    [HttpGet]
    public async Task<ActionResult<PagedResult<PublicWarehouseDto>>> Search(
        [FromQuery] WarehouseSearchQuery q)
    {
        if (q.RadiusKm.HasValue && (!q.Latitude.HasValue || !q.Longitude.HasValue))
        {
            ModelState.AddModelError(nameof(q.RadiusKm), "Latitude and longitude are required for radius search.");
            return ValidationProblem(ModelState);
        }

        var now = DateTime.UtcNow;
        var query = _db.WarehouseListings
            .AsNoTracking()
            .Where(w => w.Status == ListingStatus.Approved);

        if (!string.IsNullOrWhiteSpace(q.City))
        {
            var pattern = $"%{EscapeLike(q.City.Trim())}%";
            query = query.Where(w => EF.Functions.ILike(w.City, pattern));
        }

        if (q.MinSize.HasValue) query = query.Where(w => w.SizeSqFt >= q.MinSize.Value);
        if (q.MaxSize.HasValue) query = query.Where(w => w.SizeSqFt <= q.MaxSize.Value);
        if (q.MinPrice.HasValue) query = query.Where(w => w.PricePerMonth >= q.MinPrice.Value);
        if (q.MaxPrice.HasValue) query = query.Where(w => w.PricePerMonth <= q.MaxPrice.Value);
        if (q.Type.HasValue) query = query.Where(w => w.Type == q.Type.Value);

        if (q.AvailableOn.HasValue)
        {
            var day = q.AvailableOn.Value;

            query = query.Where(w =>
                !w.Bookings.Any(b =>
                    b.StartDate <= day
                    && b.EndDate > day
                    && (b.Status == BookingStatus.Confirmed
                        || b.Status == BookingStatus.Pending
                        || (b.Status == BookingStatus.PendingPayment && b.HoldExpiresAt > now)))
                && !w.BlockedDates.Any(d => d.StartDate <= day && d.EndDate >= day));
        }

        foreach (var amenity in SplitTerms(q.Amenities))
        {
            var pattern = $"%{EscapeLike(amenity)}%";
            query = query.Where(w => w.Amenities != null && EF.Functions.ILike(w.Amenities, pattern));
        }

        query = q.Sort switch
        {
            "priceAsc" => query
                .OrderByDescending(w => w.IsFeatured && (w.FeaturedUntil == null || w.FeaturedUntil > now))
                .ThenBy(w => w.PricePerMonth)
                .ThenBy(w => w.Id),
            "priceDesc" => query
                .OrderByDescending(w => w.IsFeatured && (w.FeaturedUntil == null || w.FeaturedUntil > now))
                .ThenByDescending(w => w.PricePerMonth)
                .ThenBy(w => w.Id),
            "sizeDesc" => query
                .OrderByDescending(w => w.IsFeatured && (w.FeaturedUntil == null || w.FeaturedUntil > now))
                .ThenByDescending(w => w.SizeSqFt)
                .ThenBy(w => w.Id),
            _ => query
                .OrderByDescending(w => w.IsFeatured && (w.FeaturedUntil == null || w.FeaturedUntil > now))
                .ThenByDescending(w => w.CreatedAt)
                .ThenBy(w => w.Id)
        };

        if (q.RadiusKm.HasValue)
            return Ok(await SearchWithinRadiusAsync(query, q));

        var total = await query.CountAsync();

        var items = await ToPublicDto(query, now)
            .Skip((q.Page - 1) * q.PageSize)
            .Take(q.PageSize)
            .ToListAsync();
        await MarkSavedAsync(items);

        return Ok(new PagedResult<PublicWarehouseDto>
        {
            Items = items,
            Page = q.Page,
            PageSize = q.PageSize,
            TotalCount = total
        });
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PublicWarehouseDto>> GetOne(int id)
    {
        var now = DateTime.UtcNow;
        var dto = await _db.WarehouseListings
            .AsNoTracking()
            .Where(w => w.Id == id && w.Status == ListingStatus.Approved)
            .Select(w => new PublicWarehouseDto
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
                OwnerName = w.Owner.Name,
                AverageRating = w.Reviews.Average(r => (double?)r.Rating),
                ReviewCount = w.Reviews.Count,
                IsFeatured = w.IsFeatured && (w.FeaturedUntil == null || w.FeaturedUntil > now),
                FeaturedUntil = w.FeaturedUntil,
                ImageUrls = w.Images
                    .Where(i => i.Status == ImageStatus.Approved)
                    .OrderByDescending(i => i.IsCover)
                    .ThenBy(i => i.DisplayOrder)
                    .ThenBy(i => i.Id)
                    .Select(i => i.Url)
                    .ToList(),
                VerifiedDocumentTypes = w.Documents
                    .Where(d => d.Status == WarehouseDocumentStatus.Approved
                        && (d.ExpiresOn == null || d.ExpiresOn >= DateOnly.FromDateTime(DateTime.UtcNow)))
                    .Select(d => d.Type)
                    .Distinct()
                    .ToList()
            })
            .FirstOrDefaultAsync();

        if (dto is not null)
            await MarkSavedAsync([dto]);

        return dto is null ? NotFound() : Ok(dto);
    }

    [HttpGet("{id:int}/availability")]
    public async Task<ActionResult<List<UnavailableRange>>> Availability(int id)
    {
        var exists = await _db.WarehouseListings
            .AnyAsync(w => w.Id == id && w.Status == ListingStatus.Approved);
        if (!exists) return NotFound();

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var now = DateTime.UtcNow;

        var booked = await _db.Bookings
            .AsNoTracking()
            .Where(b => b.WarehouseListingId == id
                && b.EndDate > today
                && (b.Status == BookingStatus.Confirmed
                    || b.Status == BookingStatus.Pending
                    || (b.Status == BookingStatus.PendingPayment && b.HoldExpiresAt > now)))
            .Select(b => new { b.StartDate, b.EndDate })
            .ToListAsync();

        var blocked = await _db.BlockedDates
            .AsNoTracking()
            .Where(d => d.WarehouseListingId == id && d.EndDate >= today)
            .Select(d => new { d.StartDate, d.EndDate })
            .ToListAsync();

        var ranges = booked
            .Select(b => new UnavailableRange { Start = b.StartDate, End = b.EndDate })
            .Concat(blocked.Select(d => new UnavailableRange { Start = d.StartDate, End = d.EndDate.AddDays(1) }))
            .OrderBy(r => r.Start)
            .ToList();

        return Ok(ranges);
    }

    [HttpGet("{id:int}/reviews")]
    public async Task<ActionResult<List<ReviewDto>>> GetReviews(int id)
    {
        var exists = await _db.WarehouseListings
            .AnyAsync(w => w.Id == id && w.Status == ListingStatus.Approved);
        if (!exists) return NotFound();

        var rows = await _db.Reviews
            .AsNoTracking()
            .Where(r => r.WarehouseListingId == id)
            .OrderByDescending(r => r.CreatedAt)
            .Take(50)
            .Select(r => new
            {
                r.Id,
                r.Rating,
                r.Comment,
                r.CreatedAt,
                r.OwnerReply,
                r.OwnerReplyAt,
                ReviewerName = r.Renter.Name
            })
            .ToListAsync();

        return Ok(rows.Select(r => new ReviewDto
        {
            Id = r.Id,
            Rating = r.Rating,
            Comment = r.Comment,
            CreatedAt = r.CreatedAt,
            ReviewerName = ShortName(r.ReviewerName),
            OwnerReply = r.OwnerReply,
            OwnerReplyAt = r.OwnerReplyAt
        }).ToList());
    }

    // "Prince Raj" becomes "Prince R.", so full names stay private.
    private static string ShortName(string full)
    {
        var parts = full.Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (parts.Length == 0) return "Renter";
        return parts.Length == 1 ? parts[0] : $"{parts[0]} {parts[^1][0]}.";
    }

    // Stops "%" and "_" typed by a user from acting as wildcards.
    private static string EscapeLike(string s) =>
        s.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");

    private static IQueryable<PublicWarehouseDto> ToPublicDto(IQueryable<WarehouseListing> query, DateTime now) =>
        query.Select(w => new PublicWarehouseDto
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
            OwnerName = w.Owner.Name,
            AverageRating = w.Reviews.Average(r => (double?)r.Rating),
            ReviewCount = w.Reviews.Count,
            IsFeatured = w.IsFeatured && (w.FeaturedUntil == null || w.FeaturedUntil > now),
            FeaturedUntil = w.FeaturedUntil,
            ImageUrls = w.Images
                .Where(i => i.Status == ImageStatus.Approved)
                .OrderByDescending(i => i.IsCover)
                .ThenBy(i => i.DisplayOrder)
                .ThenBy(i => i.Id)
                .Select(i => i.Url)
                .ToList(),
            VerifiedDocumentTypes = w.Documents
                .Where(d => d.Status == WarehouseDocumentStatus.Approved
                    && (d.ExpiresOn == null || d.ExpiresOn >= DateOnly.FromDateTime(DateTime.UtcNow)))
                .Select(d => d.Type)
                .Distinct()
                .ToList()
        });

    private static IEnumerable<string> SplitTerms(string? text) =>
        string.IsNullOrWhiteSpace(text)
            ? []
            : text.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Where(t => t.Length > 0)
                .Take(8);

    private async Task<PagedResult<PublicWarehouseDto>> SearchWithinRadiusAsync(
        IQueryable<WarehouseListing> query,
        WarehouseSearchQuery q)
    {
        var latitude = q.Latitude!.Value;
        var longitude = q.Longitude!.Value;
        var radiusKm = q.RadiusKm!.Value;

        var matches = (await ToPublicDto(
                    query.Where(w => w.Latitude.HasValue && w.Longitude.HasValue),
                    DateTime.UtcNow)
                .ToListAsync())
            .Where(w => DistanceKm(latitude, longitude, w.Latitude!.Value, w.Longitude!.Value) <= radiusKm)
            .ToList();
        await MarkSavedAsync(matches);

        return new PagedResult<PublicWarehouseDto>
        {
            Items = matches
                .Skip((q.Page - 1) * q.PageSize)
                .Take(q.PageSize)
                .ToList(),
            Page = q.Page,
            PageSize = q.PageSize,
            TotalCount = matches.Count
        };
    }

    private static double DistanceKm(double lat1, double lon1, double lat2, double lon2)
    {
        const double earthRadiusKm = 6371.0;
        var dLat = DegreesToRadians(lat2 - lat1);
        var dLon = DegreesToRadians(lon2 - lon1);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
            + Math.Cos(DegreesToRadians(lat1)) * Math.Cos(DegreesToRadians(lat2))
            * Math.Sin(dLon / 2) * Math.Sin(dLon / 2);

        return earthRadiusKm * 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
    }

    private static double DegreesToRadians(double degrees) => degrees * Math.PI / 180.0;

    private async Task MarkSavedAsync(List<PublicWarehouseDto> warehouses)
    {
        var userId = CurrentUserId;
        if (!IsRenter || userId is null || warehouses.Count == 0)
            return;

        var ids = warehouses.Select(w => w.Id).ToList();
        var savedIds = await _db.SavedWarehouses
            .AsNoTracking()
            .Where(s => s.UserId == userId.Value && ids.Contains(s.WarehouseListingId))
            .Select(s => s.WarehouseListingId)
            .ToListAsync();

        var saved = savedIds.ToHashSet();
        foreach (var warehouse in warehouses)
            warehouse.IsSaved = saved.Contains(warehouse.Id);
    }
}
