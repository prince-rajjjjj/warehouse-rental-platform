using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Data;
using Warehouse.Api.Dtos;
using Warehouse.Api.Models;

namespace Warehouse.Api.Controllers;

[ApiController]
[Route("saved-warehouses")]
[Authorize(Roles = "Renter")]
public class SavedWarehousesController : ControllerBase
{
    private readonly AppDbContext _db;

    public SavedWarehousesController(AppDbContext db) => _db = db;

    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public async Task<ActionResult<List<PublicWarehouseDto>>> GetAll()
    {
        var userId = CurrentUserId;
        var now = DateTime.UtcNow;
        var items = await _db.SavedWarehouses
            .AsNoTracking()
            .Where(s => s.UserId == userId && s.WarehouseListing.Status == ListingStatus.Approved)
            .OrderByDescending(s => s.CreatedAt)
            .Select(s => new PublicWarehouseDto
            {
                Id = s.WarehouseListing.Id,
                Title = s.WarehouseListing.Title,
                Description = s.WarehouseListing.Description,
                City = s.WarehouseListing.City,
                State = s.WarehouseListing.State,
                PostalCode = s.WarehouseListing.PostalCode,
                Locality = s.WarehouseListing.Locality,
                Landmark = s.WarehouseListing.Landmark,
                Address = s.WarehouseListing.Address,
                Latitude = s.WarehouseListing.Latitude,
                Longitude = s.WarehouseListing.Longitude,
                SizeSqFt = s.WarehouseListing.SizeSqFt,
                PricePerMonth = s.WarehouseListing.PricePerMonth,
                Type = s.WarehouseListing.Type,
                Amenities = s.WarehouseListing.Amenities,
                OwnerName = s.WarehouseListing.Owner.Name,
                AverageRating = s.WarehouseListing.Reviews.Average(r => (double?)r.Rating),
                ReviewCount = s.WarehouseListing.Reviews.Count,
                IsFeatured = s.WarehouseListing.IsFeatured
                    && (s.WarehouseListing.FeaturedUntil == null || s.WarehouseListing.FeaturedUntil > now),
                FeaturedUntil = s.WarehouseListing.FeaturedUntil,
                IsSaved = true,
                ImageUrls = s.WarehouseListing.Images
                    .Where(i => i.Status == ImageStatus.Approved)
                    .OrderByDescending(i => i.IsCover)
                    .ThenBy(i => i.DisplayOrder)
                    .ThenBy(i => i.Id)
                    .Select(i => i.Url)
                    .ToList(),
                VerifiedDocumentTypes = s.WarehouseListing.Documents
                    .Where(d => d.Status == WarehouseDocumentStatus.Approved
                        && (d.ExpiresOn == null || d.ExpiresOn >= DateOnly.FromDateTime(DateTime.UtcNow)))
                    .Select(d => d.Type)
                    .Distinct()
                    .ToList()
            })
            .ToListAsync();

        return Ok(items);
    }

    [HttpPost("{warehouseId:int}")]
    public async Task<IActionResult> Save(int warehouseId)
    {
        var exists = await _db.WarehouseListings.AnyAsync(w =>
            w.Id == warehouseId && w.Status == ListingStatus.Approved);
        if (!exists)
            return NotFound();

        var userId = CurrentUserId;
        var alreadySaved = await _db.SavedWarehouses.AnyAsync(s =>
            s.UserId == userId && s.WarehouseListingId == warehouseId);
        if (!alreadySaved)
        {
            _db.SavedWarehouses.Add(new SavedWarehouse
            {
                UserId = userId,
                WarehouseListingId = warehouseId
            });
            await _db.SaveChangesAsync();
        }

        return NoContent();
    }

    [HttpDelete("{warehouseId:int}")]
    public async Task<IActionResult> Remove(int warehouseId)
    {
        var userId = CurrentUserId;
        var saved = await _db.SavedWarehouses.FindAsync(userId, warehouseId);
        if (saved is not null)
        {
            _db.SavedWarehouses.Remove(saved);
            await _db.SaveChangesAsync();
        }

        return NoContent();
    }
}
