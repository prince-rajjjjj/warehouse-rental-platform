using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Warehouse.Api.Data;
using Warehouse.Api.Models;
using Warehouse.Api.Services;

namespace Warehouse.Tests;

public class BookingServiceTests
{
    [Fact]
    public async Task CreateAsync_creates_pending_payment_booking_when_dates_are_available()
    {
        await using var db = CreateDb();
        var warehouse = SeedWarehouse(db);
        var renter = SeedUser(db, UserRole.Renter, "renter@example.com");
        await db.SaveChangesAsync();

        var result = await new BookingService(db).CreateAsync(
            renter.Id,
            warehouse.Id,
            new DateOnly(2027, 2, 1),
            new DateOnly(2027, 2, 15));

        Assert.Null(result.Error);
        Assert.Equal(201, result.StatusCode);
        Assert.NotNull(result.Booking);
        Assert.Equal(BookingStatus.PendingPayment, result.Booking.Status);
        Assert.Equal(new DateOnly(2027, 2, 1), result.Booking.StartDate);
        Assert.Equal(new DateOnly(2027, 2, 15), result.Booking.EndDate);
        Assert.Equal(21000m, result.Booking.TotalAmount);
        Assert.True(result.Booking.HoldExpiresAt > DateTime.UtcNow);
    }

    [Fact]
    public async Task CreateAsync_rejects_too_short_booking()
    {
        await using var db = CreateDb();
        var warehouse = SeedWarehouse(db);
        var renter = SeedUser(db, UserRole.Renter, "renter@example.com");
        await db.SaveChangesAsync();

        var result = await new BookingService(db).CreateAsync(
            renter.Id,
            warehouse.Id,
            new DateOnly(2027, 2, 1),
            new DateOnly(2027, 2, 7));

        Assert.Equal(400, result.StatusCode);
        Assert.Equal($"The minimum booking is {BookingRules.MinDays} days.", result.Error);
        Assert.Empty(db.Bookings);
    }

    [Fact]
    public async Task CreateAsync_rejects_unapproved_warehouse()
    {
        await using var db = CreateDb();
        var warehouse = SeedWarehouse(db, ListingStatus.Pending);
        var renter = SeedUser(db, UserRole.Renter, "renter@example.com");
        await db.SaveChangesAsync();

        var result = await new BookingService(db).CreateAsync(
            renter.Id,
            warehouse.Id,
            new DateOnly(2027, 2, 1),
            new DateOnly(2027, 2, 15));

        Assert.Equal(404, result.StatusCode);
        Assert.Equal("This warehouse was not found.", result.Error);
        Assert.Empty(db.Bookings);
    }

    [Fact]
    public async Task CreateAsync_rejects_overlap_with_confirmed_booking()
    {
        await using var db = CreateDb();
        var warehouse = SeedWarehouse(db);
        var firstRenter = SeedUser(db, UserRole.Renter, "first@example.com");
        var secondRenter = SeedUser(db, UserRole.Renter, "second@example.com");
        db.Bookings.Add(new Booking
        {
            WarehouseListing = warehouse,
            Renter = firstRenter,
            StartDate = new DateOnly(2027, 2, 1),
            EndDate = new DateOnly(2027, 2, 15),
            TotalAmount = 21000m,
            Status = BookingStatus.Confirmed
        });
        await db.SaveChangesAsync();

        var result = await new BookingService(db).CreateAsync(
            secondRenter.Id,
            warehouse.Id,
            new DateOnly(2027, 2, 10),
            new DateOnly(2027, 2, 24));

        Assert.Equal(409, result.StatusCode);
        Assert.Equal("These dates are no longer available.", result.Error);
        Assert.Single(db.Bookings);
    }

    [Fact]
    public async Task CreateAsync_allows_back_to_back_booking()
    {
        await using var db = CreateDb();
        var warehouse = SeedWarehouse(db);
        var firstRenter = SeedUser(db, UserRole.Renter, "first@example.com");
        var secondRenter = SeedUser(db, UserRole.Renter, "second@example.com");
        db.Bookings.Add(new Booking
        {
            WarehouseListing = warehouse,
            Renter = firstRenter,
            StartDate = new DateOnly(2027, 2, 1),
            EndDate = new DateOnly(2027, 2, 15),
            TotalAmount = 21000m,
            Status = BookingStatus.Confirmed
        });
        await db.SaveChangesAsync();

        var result = await new BookingService(db).CreateAsync(
            secondRenter.Id,
            warehouse.Id,
            new DateOnly(2027, 2, 15),
            new DateOnly(2027, 3, 1));

        Assert.Null(result.Error);
        Assert.Equal(201, result.StatusCode);
        Assert.Equal(2, await db.Bookings.CountAsync());
    }

    [Fact]
    public async Task CreateAsync_ignores_expired_payment_holds()
    {
        await using var db = CreateDb();
        var warehouse = SeedWarehouse(db);
        var firstRenter = SeedUser(db, UserRole.Renter, "first@example.com");
        var secondRenter = SeedUser(db, UserRole.Renter, "second@example.com");
        db.Bookings.Add(new Booking
        {
            WarehouseListing = warehouse,
            Renter = firstRenter,
            StartDate = new DateOnly(2027, 2, 1),
            EndDate = new DateOnly(2027, 2, 15),
            TotalAmount = 21000m,
            Status = BookingStatus.PendingPayment,
            HoldExpiresAt = DateTime.UtcNow.AddMinutes(-1)
        });
        await db.SaveChangesAsync();

        var result = await new BookingService(db).CreateAsync(
            secondRenter.Id,
            warehouse.Id,
            new DateOnly(2027, 2, 1),
            new DateOnly(2027, 2, 15));

        Assert.Null(result.Error);
        Assert.Equal(201, result.StatusCode);
        Assert.Equal(2, await db.Bookings.CountAsync());
    }

    [Fact]
    public async Task CreateAsync_rejects_overlap_with_active_payment_hold()
    {
        await using var db = CreateDb();
        var warehouse = SeedWarehouse(db);
        var firstRenter = SeedUser(db, UserRole.Renter, "first@example.com");
        var secondRenter = SeedUser(db, UserRole.Renter, "second@example.com");
        db.Bookings.Add(new Booking
        {
            WarehouseListing = warehouse,
            Renter = firstRenter,
            StartDate = new DateOnly(2027, 2, 1),
            EndDate = new DateOnly(2027, 2, 15),
            TotalAmount = 21000m,
            Status = BookingStatus.PendingPayment,
            HoldExpiresAt = DateTime.UtcNow.AddMinutes(5)
        });
        await db.SaveChangesAsync();

        var result = await new BookingService(db).CreateAsync(
            secondRenter.Id,
            warehouse.Id,
            new DateOnly(2027, 2, 1),
            new DateOnly(2027, 2, 15));

        Assert.Equal(409, result.StatusCode);
        Assert.Equal("These dates are no longer available.", result.Error);
        Assert.Single(db.Bookings);
    }

    [Fact]
    public async Task CreateAsync_rejects_owner_blocked_dates_inclusive_end()
    {
        await using var db = CreateDb();
        var warehouse = SeedWarehouse(db);
        var renter = SeedUser(db, UserRole.Renter, "renter@example.com");
        db.BlockedDates.Add(new BlockedDate
        {
            WarehouseListing = warehouse,
            StartDate = new DateOnly(2027, 2, 10),
            EndDate = new DateOnly(2027, 2, 15)
        });
        await db.SaveChangesAsync();

        var result = await new BookingService(db).CreateAsync(
            renter.Id,
            warehouse.Id,
            new DateOnly(2027, 2, 15),
            new DateOnly(2027, 2, 22));

        Assert.Equal(409, result.StatusCode);
        Assert.Equal("The owner has blocked some of these dates.", result.Error);
        Assert.Empty(db.Bookings);
    }

    private static AppDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning))
            .Options;

        return new AppDbContext(options);
    }

    private static WarehouseListing SeedWarehouse(
        AppDbContext db,
        ListingStatus status = ListingStatus.Approved,
        decimal pricePerMonth = 45000m)
    {
        var owner = SeedUser(db, UserRole.Owner, $"owner-{Guid.NewGuid():N}@example.com");
        var warehouse = new WarehouseListing
        {
            Owner = owner,
            Title = "Central Storage",
            Description = "Large dry warehouse close to the main road.",
            City = "Delhi",
            Address = "12 Market Road",
            SizeSqFt = 5000,
            PricePerMonth = pricePerMonth,
            Type = WarehouseType.Dry,
            Status = status
        };
        db.WarehouseListings.Add(warehouse);
        return warehouse;
    }

    private static User SeedUser(AppDbContext db, UserRole role, string email)
    {
        var user = new User
        {
            Name = role.ToString(),
            Email = email,
            PasswordHash = "hash",
            Role = role
        };
        db.Users.Add(user);
        return user;
    }
}
