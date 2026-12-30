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
[Route("owner/warehouses/{warehouseId:int}/images")]
[Authorize(Roles = "Owner")]
public class OwnerImagesController : ControllerBase
{
    private const int MaxImages = 8;

    private readonly AppDbContext _db;
    private readonly ImageStorageService _storage;

    public OwnerImagesController(AppDbContext db, ImageStorageService storage)
    {
        _db = db;
        _storage = storage;
    }

    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpPost]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<ActionResult<ImageDto>> Upload(int warehouseId, IFormFile file)
    {
        var owns = await _db.WarehouseListings
            .AnyAsync(w => w.Id == warehouseId && w.OwnerId == CurrentUserId);
        if (!owns) return NotFound();

        var count = await _db.WarehouseImages.CountAsync(i => i.WarehouseListingId == warehouseId);
        if (count >= MaxImages)
            return Conflict(new { message = $"A warehouse can have at most {MaxImages} photos." });

        var nextOrder = (await _db.WarehouseImages
            .Where(i => i.WarehouseListingId == warehouseId)
            .MaxAsync(i => (int?)i.DisplayOrder) ?? 0) + 1;

        var saved = await _storage.SaveAsync(file);
        if (!saved.Success)
            return BadRequest(new { message = saved.Error });

        var image = new WarehouseImage
        {
            WarehouseListingId = warehouseId,
            Url = saved.Url!,
            Status = ImageStatus.Draft,
            DisplayOrder = nextOrder,
            IsCover = count == 0
        };
        _db.WarehouseImages.Add(image);
        await _db.SaveChangesAsync();

        return Ok(ToDto(image));
    }

    [HttpDelete("{imageId:int}")]
    public async Task<ActionResult<List<ImageDto>>> Delete(int warehouseId, int imageId)
    {
        var image = await _db.WarehouseImages
            .Include(i => i.WarehouseListing)
            .FirstOrDefaultAsync(i => i.Id == imageId
                && i.WarehouseListingId == warehouseId
                && i.WarehouseListing.OwnerId == CurrentUserId);

        if (image is null) return NotFound();

        var wasCover = image.IsCover;
        _db.WarehouseImages.Remove(image);
        await _db.SaveChangesAsync();
        _storage.Delete(image.Url);

        var remaining = await _db.WarehouseImages
            .Where(i => i.WarehouseListingId == warehouseId)
            .OrderBy(i => i.DisplayOrder)
            .ThenBy(i => i.Id)
            .ToListAsync();

        NormalizeOrders(remaining);
        if (remaining.Count > 0 && (wasCover || !remaining.Any(i => i.IsCover)))
        {
            foreach (var img in remaining) img.IsCover = false;
            remaining[0].IsCover = true;
        }

        await _db.SaveChangesAsync();
        return Ok(await GetImageDtosAsync(warehouseId));
    }

    [HttpPut("reorder")]
    public async Task<ActionResult<List<ImageDto>>> Reorder(int warehouseId, ReorderImagesRequest req)
    {
        var owns = await _db.WarehouseListings
            .AnyAsync(w => w.Id == warehouseId && w.OwnerId == CurrentUserId);
        if (!owns) return NotFound();

        var images = await _db.WarehouseImages
            .Where(i => i.WarehouseListingId == warehouseId)
            .ToListAsync();

        var requested = req.Images
            .OrderBy(i => i.DisplayOrder)
            .ThenBy(i => i.Id)
            .Select((i, index) => new { i.Id, Order = index + 1 })
            .ToList();

        if (requested.Count != images.Count || requested.Select(i => i.Id).Distinct().Count() != images.Count)
            return BadRequest(new { message = "Send the complete photo order for this warehouse." });

        var orderById = requested.ToDictionary(i => i.Id, i => i.Order);
        if (images.Any(i => !orderById.ContainsKey(i.Id)))
            return BadRequest(new { message = "One or more photos do not belong to this warehouse." });

        foreach (var image in images)
            image.DisplayOrder = orderById[image.Id];

        await _db.SaveChangesAsync();
        return Ok(await GetImageDtosAsync(warehouseId));
    }

    [HttpPut("cover")]
    public async Task<ActionResult<List<ImageDto>>> SetCover(int warehouseId, CoverImageRequest req)
    {
        var owns = await _db.WarehouseListings
            .AnyAsync(w => w.Id == warehouseId && w.OwnerId == CurrentUserId);
        if (!owns) return NotFound();

        var images = await _db.WarehouseImages
            .Where(i => i.WarehouseListingId == warehouseId)
            .ToListAsync();

        var cover = images.FirstOrDefault(i => i.Id == req.ImageId);
        if (cover is null) return NotFound();

        foreach (var image in images)
            image.IsCover = image.Id == req.ImageId;

        await _db.SaveChangesAsync();
        return Ok(await GetImageDtosAsync(warehouseId));
    }

    private async Task<List<ImageDto>> GetImageDtosAsync(int warehouseId) =>
        await _db.WarehouseImages
            .AsNoTracking()
            .Where(i => i.WarehouseListingId == warehouseId)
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
            .ToListAsync();

    private static ImageDto ToDto(WarehouseImage image) => new()
    {
        Id = image.Id,
        Url = image.Url,
        Status = image.Status.ToString(),
        DisplayOrder = image.DisplayOrder,
        IsCover = image.IsCover
    };

    private static void NormalizeOrders(List<WarehouseImage> images)
    {
        for (var i = 0; i < images.Count; i++)
            images[i].DisplayOrder = i + 1;
    }
}
