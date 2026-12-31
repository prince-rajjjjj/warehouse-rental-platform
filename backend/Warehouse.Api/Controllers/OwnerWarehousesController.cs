using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Data;
using Warehouse.Api.Dtos;
using Warehouse.Api.Models;

namespace Warehouse.Api.Controllers;

[ApiController]
[Route("owner/warehouses")]
[Authorize(Roles = "Owner")]
public class OwnerWarehousesController : ControllerBase
{
    private readonly AppDbContext _db;

    public OwnerWarehousesController(AppDbContext db) => _db = db;

    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public async Task<ActionResult<List<WarehouseDto>>> GetMine()
    {
        var items = await _db.WarehouseListings
            .AsNoTracking()
            .Include(w => w.Images)
            .Include(w => w.Documents)
            .Where(w => w.OwnerId == CurrentUserId)
            .OrderByDescending(w => w.CreatedAt)
            .ToListAsync();

        return Ok(items.Select(ToDto).ToList());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<WarehouseDto>> GetOne(int id)
    {
        var w = await _db.WarehouseListings
            .AsNoTracking()
            .Include(x => x.Images)
            .Include(x => x.Documents)
            .FirstOrDefaultAsync(x => x.Id == id && x.OwnerId == CurrentUserId);

        return w is null ? NotFound() : Ok(ToDto(w));
    }

    [HttpPost]
    public async Task<ActionResult<WarehouseDto>> Create(WarehouseRequest req)
    {
        var w = new WarehouseListing
        {
            OwnerId = CurrentUserId,
            Status = ListingStatus.Pending
        };
        Apply(w, req);

        _db.WarehouseListings.Add(w);
        await _db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetOne), new { id = w.Id }, ToDto(w));
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<WarehouseDto>> Update(int id, WarehouseRequest req)
    {
        var w = await _db.WarehouseListings
            .Include(x => x.Images)
            .Include(x => x.Documents)
            .FirstOrDefaultAsync(x => x.Id == id && x.OwnerId == CurrentUserId);

        if (w is null) return NotFound();

        // Compare BEFORE applying the changes, while the old values are still there.
        var needsReview = w.Status == ListingStatus.Rejected
            || w.Title != req.Title.Trim()
            || w.Description != req.Description.Trim()
            || w.City != req.City.Trim()
            || Clean(w.State) != Clean(req.State)
            || Clean(w.PostalCode) != Clean(req.PostalCode)
            || Clean(w.Locality) != Clean(req.Locality)
            || Clean(w.Landmark) != Clean(req.Landmark)
            || w.Address != req.Address.Trim()
            || w.Type != req.Type
            || w.SizeSqFt != req.SizeSqFt;

        Apply(w, req);

        if (needsReview) w.Status = ListingStatus.Pending;

        // Saving is what sends the new (draft) photos to the admin.
        foreach (var img in w.Images.Where(i => i.Status == ImageStatus.Draft))
            img.Status = ImageStatus.Pending;

        foreach (var doc in w.Documents.Where(d => d.Status == WarehouseDocumentStatus.Draft))
            doc.Status = WarehouseDocumentStatus.Pending;

        await _db.SaveChangesAsync();
        return Ok(ToDto(w));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var w = await _db.WarehouseListings
            .FirstOrDefaultAsync(x => x.Id == id && x.OwnerId == CurrentUserId);

        if (w is null) return NotFound();

        if (await _db.Bookings.AnyAsync(b => b.WarehouseListingId == id))
            return Conflict(new { message = "This warehouse has bookings, so it can't be deleted." });

        _db.WarehouseListings.Remove(w);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    private static void Apply(WarehouseListing w, WarehouseRequest r)
    {
        w.Title = r.Title.Trim();
        w.Description = r.Description.Trim();
        w.City = r.City.Trim();
        w.State = Clean(r.State);
        w.PostalCode = Clean(r.PostalCode);
        w.Locality = Clean(r.Locality);
        w.Landmark = Clean(r.Landmark);
        w.Address = r.Address.Trim();
        w.Latitude = r.Latitude;
        w.Longitude = r.Longitude;
        w.SizeSqFt = r.SizeSqFt;
        w.PricePerMonth = r.PricePerMonth;
        w.Type = r.Type;
        w.Amenities = string.IsNullOrWhiteSpace(r.Amenities) ? null : r.Amenities.Trim();
    }

    private static WarehouseDto ToDto(WarehouseListing w) => new()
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
        IsFeatured = IsActivelyFeatured(w),
        FeaturedUntil = w.FeaturedUntil,
        CreatedAt = w.CreatedAt,
        ImageUrls = OrderedImages(w.Images).Select(i => i.Url).ToList(),
        Images = OrderedImages(w.Images).Select(i => new ImageDto
        {
            Id = i.Id,
            Url = i.Url,
            Status = i.Status.ToString(),
            DisplayOrder = i.DisplayOrder,
            IsCover = i.IsCover
        }).ToList(),
        Documents = w.Documents
            .OrderBy(d => d.Type)
            .ThenByDescending(d => d.UploadedAt)
            .Select(ToDocumentDto)
            .ToList()
    };

    private static IEnumerable<WarehouseImage> OrderedImages(IEnumerable<WarehouseImage> images) =>
        images
            .OrderByDescending(i => i.IsCover)
            .ThenBy(i => i.DisplayOrder)
            .ThenBy(i => i.Id);

    private static bool IsActivelyFeatured(WarehouseListing w) =>
        w.IsFeatured && (w.FeaturedUntil == null || w.FeaturedUntil > DateTime.UtcNow);

    private static string? Clean(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static WarehouseDocumentDto ToDocumentDto(WarehouseDocument d) => new()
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
    };

    private static string DocumentLabel(WarehouseDocumentType type) => type switch
    {
        WarehouseDocumentType.OwnershipProof => "Ownership proof",
        WarehouseDocumentType.FireSafetyCertificate => "Fire safety certificate",
        WarehouseDocumentType.Insurance => "Insurance",
        WarehouseDocumentType.BusinessRegistration => "Business registration",
        _ => "Other compliance"
    };
}
