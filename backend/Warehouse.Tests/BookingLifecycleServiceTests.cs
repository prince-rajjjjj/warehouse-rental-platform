using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Data;
using Warehouse.Api.Models;
using Warehouse.Api.Services;

namespace Warehouse.Tests;

public class BookingLifecycleServiceTests
{
    [Fact]
    public async Task ApplyAsync_cancels_expired_payment_holds_and_fails_created_payments()
    {
        await using var db = CreateDb();
        var booking = SeedBooking(
            db,
            BookingStatus.PendingPayment,
            new DateOnly(2027, 2, 1),
            new DateOnly(2027, 2, 15),
            new DateTime(2027, 1, 1, 11, 59, 0, DateTimeKind.Utc));
        booking.Payments.Add(new Payment
        {
            RazorpayOrderId = "order_expired",
            Amount = booking.TotalAmount,
            Status = PaymentStatus.Created
        });
        await db.SaveChangesAsync();

        var result = await new BookingLifecycleService(db)
            .ApplyAsync(new DateTime(2027, 1, 1, 12, 0, 0, DateTimeKind.Utc));

        Assert.Equal(1, result.ExpiredHoldsCancelled);
        Assert.Equal(0, result.BookingsCompleted);

        var saved = await db.Bookings.Include(b => b.Payments).SingleAsync();
        Assert.Equal(BookingStatus.Cancelled, saved.Status);
        Assert.Null(saved.HoldExpiresAt);
        Assert.Equal(PaymentStatus.Failed, saved.Payments.Single().Status);
    }

    [Fact]
    public async Task ApplyAsync_marks_confirmed_booking_completed_after_exclusive_end_date()
    {
        await using var db = CreateDb();
        SeedBooking(
            db,
            BookingStatus.Confirmed,
            new DateOnly(2027, 2, 1),
            new DateOnly(2027, 2, 15));
        await db.SaveChangesAsync();

        var result = await new BookingLifecycleService(db)
            .ApplyAsync(new DateTime(2027, 2, 15, 0, 0, 0, DateTimeKind.Utc));

        Assert.Equal(0, result.ExpiredHoldsCancelled);
        Assert.Equal(1, result.BookingsCompleted);
        Assert.Equal(BookingStatus.Completed, db.Bookings.Single().Status);
    }

    [Fact]
    public async Task ApplyAsync_keeps_active_hold_and_in_progress_booking_unchanged()
    {
        await using var db = CreateDb();
        SeedBooking(
            db,
            BookingStatus.PendingPayment,
            new DateOnly(2027, 2, 1),
            new DateOnly(2027, 2, 15),
            new DateTime(2027, 2, 15, 0, 5, 0, DateTimeKind.Utc));
        SeedBooking(
            db,
            BookingStatus.Confirmed,
            new DateOnly(2027, 2, 1),
            new DateOnly(2027, 2, 15));
        await db.SaveChangesAsync();

        var result = await new BookingLifecycleService(db)
            .ApplyAsync(new DateTime(2027, 2, 14, 23, 59, 0, DateTimeKind.Utc));

        Assert.Equal(0, result.ExpiredHoldsCancelled);
        Assert.Equal(0, result.BookingsCompleted);
        Assert.Contains(db.Bookings, b => b.Status == BookingStatus.PendingPayment);
        Assert.Contains(db.Bookings, b => b.Status == BookingStatus.Confirmed);
    }

    private static AppDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        return new AppDbContext(options);
    }

    private static Booking SeedBooking(
        AppDbContext db,
        BookingStatus status,
        DateOnly start,
        DateOnly end,
        DateTime? holdExpiresAt = null)
    {
        var owner = new User
        {
            Name = "Owner",
            Email = $"owner-{Guid.NewGuid():N}@example.com",
            PasswordHash = "hash",
            Role = UserRole.Owner
        };
        var renter = new User
        {
            Name = "Renter",
            Email = $"renter-{Guid.NewGuid():N}@example.com",
            PasswordHash = "hash",
            Role = UserRole.Renter
        };
        var warehouse = new WarehouseListing
        {
            Owner = owner,
            Title = "Central Storage",
            Description = "Large dry warehouse close to the main road.",
            City = "Delhi",
            Address = "12 Market Road",
            SizeSqFt = 5000,
            PricePerMonth = 45000m,
            Type = WarehouseType.Dry,
            Status = ListingStatus.Approved
        };
        var booking = new Booking
        {
            WarehouseListing = warehouse,
            Renter = renter,
            StartDate = start,
            EndDate = end,
            TotalAmount = 21000m,
            Status = status,
            HoldExpiresAt = holdExpiresAt
        };

        db.Bookings.Add(booking);
        return booking;
    }
}
