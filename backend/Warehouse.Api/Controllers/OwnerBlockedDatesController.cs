using System.Data;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Warehouse.Api.Data;
using Warehouse.Api.Dtos;
using Warehouse.Api.Models;

namespace Warehouse.Api.Controllers;

[ApiController]
[Route("owner/warehouses/{warehouseId:int}/blocked-dates")]
[Authorize(Roles = "Owner")]
public class OwnerBlockedDatesController : ControllerBase
{
    private const int MaxDays = 365;

    private readonly AppDbContext _db;

    public OwnerBlockedDatesController(AppDbContext db) => _db = db;

    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    private Task<bool> Owns(int warehouseId) =>
        _db.WarehouseListings.AnyAsync(w => w.Id == warehouseId && w.OwnerId == CurrentUserId);

    [HttpGet]
    public async Task<ActionResult<List<BlockedDateDto>>> GetAll(int warehouseId)
    {
        if (!await Owns(warehouseId)) return NotFound();

        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var list = await _db.BlockedDates
            .AsNoTracking()
            .Where(d => d.WarehouseListingId == warehouseId && d.EndDate >= today)
            .OrderBy(d => d.StartDate)
            .Select(d => new BlockedDateDto { Id = d.Id, StartDate = d.StartDate, EndDate = d.EndDate })
            .ToListAsync();

        return Ok(list);
    }

    [HttpPost]
    public async Task<ActionResult<BlockedDateDto>> Add(int warehouseId, BlockedDateRequest req)
    {
        if (!await Owns(warehouseId)) return NotFound();

        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        if (req.StartDate < today)
        {
            ModelState.AddModelError(nameof(req.StartDate), "The first day can't be in the past.");
            return ValidationProblem(ModelState);
        }

        if (req.EndDate < req.StartDate)
        {
            ModelState.AddModelError(nameof(req.EndDate), "The last day can't be before the first day.");
            return ValidationProblem(ModelState);
        }

        if (req.EndDate.DayNumber - req.StartDate.DayNumber + 1 > MaxDays)
        {
            ModelState.AddModelError(nameof(req.EndDate), $"You can block at most {MaxDays} days at once.");
            return ValidationProblem(ModelState);
        }

        try
        {
            await using var tx = await _db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            var now = DateTime.UtcNow;

            var hasBookings = await _db.Bookings.AnyAsync(b =>
                b.WarehouseListingId == warehouseId
                && (b.Status == BookingStatus.Confirmed
                    || b.Status == BookingStatus.Pending
                    || (b.Status == BookingStatus.PendingPayment && b.HoldExpiresAt > now))
                && b.StartDate <= req.EndDate
                && b.EndDate > req.StartDate);

            if (hasBookings)
                return Conflict(new { message = "Some of these days already have a booking, so they can't be blocked." });

            var overlaps = await _db.BlockedDates.AnyAsync(d =>
                d.WarehouseListingId == warehouseId
                && d.StartDate <= req.EndDate
                && d.EndDate >= req.StartDate);

            if (overlaps)
                return Conflict(new { message = "Some of these days are already blocked." });

            var block = new BlockedDate
            {
                WarehouseListingId = warehouseId,
                StartDate = req.StartDate,
                EndDate = req.EndDate
            };
            _db.BlockedDates.Add(block);
            await _db.SaveChangesAsync();
            await tx.CommitAsync();

            return Ok(new BlockedDateDto { Id = block.Id, StartDate = block.StartDate, EndDate = block.EndDate });
        }
        catch (Exception ex) when (IsSerializationFailure(ex))
        {
            return Conflict(new { message = "Something changed at the same moment. Please try again." });
        }
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Remove(int warehouseId, int id)
    {
        var block = await _db.BlockedDates
            .Include(d => d.WarehouseListing)
            .FirstOrDefaultAsync(d => d.Id == id
                && d.WarehouseListingId == warehouseId
                && d.WarehouseListing.OwnerId == CurrentUserId);

        if (block is null) return NotFound();

        _db.BlockedDates.Remove(block);
        await _db.SaveChangesAsync();
        return NoContent();
    }

    private static bool IsSerializationFailure(Exception ex) =>
        (ex is PostgresException pg && pg.SqlState == "40001")
        || (ex.InnerException is PostgresException inner && inner.SqlState == "40001");
}
