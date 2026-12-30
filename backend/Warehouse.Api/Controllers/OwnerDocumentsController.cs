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
[Route("owner/warehouses/{warehouseId:int}/documents")]
[Authorize(Roles = "Owner")]
public class OwnerDocumentsController : ControllerBase
{
    private const int MaxDocuments = 12;

    private readonly AppDbContext _db;
    private readonly DocumentStorageService _storage;

    public OwnerDocumentsController(AppDbContext db, DocumentStorageService storage)
    {
        _db = db;
        _storage = storage;
    }

    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpPost]
    [RequestSizeLimit(11 * 1024 * 1024)]
    public async Task<ActionResult<WarehouseDocumentDto>> Upload(
        int warehouseId,
        [FromForm] UploadWarehouseDocumentRequest req)
    {
        var owns = await _db.WarehouseListings
            .AnyAsync(w => w.Id == warehouseId && w.OwnerId == CurrentUserId);
        if (!owns) return NotFound();

        var count = await _db.WarehouseDocuments.CountAsync(d => d.WarehouseListingId == warehouseId);
        if (count >= MaxDocuments)
            return Conflict(new { message = $"A warehouse can have at most {MaxDocuments} documents." });

        if (req.File is null)
            return BadRequest(new { message = "Choose a document to upload." });

        var saved = await _storage.SaveAsync(req.File);
        if (!saved.Success)
            return BadRequest(new { message = saved.Error });

        var document = new WarehouseDocument
        {
            WarehouseListingId = warehouseId,
            Type = req.Type,
            Title = CleanTitle(req.Title, req.Type),
            OriginalFileName = saved.OriginalFileName ?? req.File.FileName,
            Url = saved.Url!,
            ExpiresOn = req.ExpiresOn,
            Status = WarehouseDocumentStatus.Draft
        };

        _db.WarehouseDocuments.Add(document);
        await _db.SaveChangesAsync();

        return Ok(ToDto(document));
    }

    [HttpDelete("{documentId:int}")]
    public async Task<ActionResult<List<WarehouseDocumentDto>>> Delete(int warehouseId, int documentId)
    {
        var document = await _db.WarehouseDocuments
            .Include(d => d.WarehouseListing)
            .FirstOrDefaultAsync(d => d.Id == documentId
                && d.WarehouseListingId == warehouseId
                && d.WarehouseListing.OwnerId == CurrentUserId);

        if (document is null) return NotFound();

        _db.WarehouseDocuments.Remove(document);
        await _db.SaveChangesAsync();
        _storage.Delete(document.Url);

        return Ok(await GetDocumentDtosAsync(warehouseId));
    }

    private async Task<List<WarehouseDocumentDto>> GetDocumentDtosAsync(int warehouseId) =>
        await _db.WarehouseDocuments
            .AsNoTracking()
            .Where(d => d.WarehouseListingId == warehouseId)
            .OrderBy(d => d.Type)
            .ThenByDescending(d => d.UploadedAt)
            .Select(d => new WarehouseDocumentDto
            {
                Id = d.Id,
                Type = d.Type,
                TypeLabel = Label(d.Type),
                Title = d.Title,
                OriginalFileName = d.OriginalFileName,
                Url = d.Url,
                Status = d.Status.ToString(),
                ExpiresOn = d.ExpiresOn,
                UploadedAt = d.UploadedAt,
                IsExpired = d.ExpiresOn != null && d.ExpiresOn < DateOnly.FromDateTime(DateTime.UtcNow)
            })
            .ToListAsync();

    private static WarehouseDocumentDto ToDto(WarehouseDocument document) => new()
    {
        Id = document.Id,
        Type = document.Type,
        TypeLabel = Label(document.Type),
        Title = document.Title,
        OriginalFileName = document.OriginalFileName,
        Url = document.Url,
        Status = document.Status.ToString(),
        ExpiresOn = document.ExpiresOn,
        UploadedAt = document.UploadedAt,
        IsExpired = document.ExpiresOn != null && document.ExpiresOn < DateOnly.FromDateTime(DateTime.UtcNow)
    };

    private static string CleanTitle(string? title, WarehouseDocumentType type) =>
        string.IsNullOrWhiteSpace(title) ? Label(type) : title.Trim()[..Math.Min(title.Trim().Length, 160)];

    private static string Label(WarehouseDocumentType type) => type switch
    {
        WarehouseDocumentType.OwnershipProof => "Ownership proof",
        WarehouseDocumentType.FireSafetyCertificate => "Fire safety certificate",
        WarehouseDocumentType.Insurance => "Insurance",
        WarehouseDocumentType.BusinessRegistration => "Business registration",
        _ => "Other compliance"
    };
}
