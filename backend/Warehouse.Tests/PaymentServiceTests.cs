using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Warehouse.Api.Data;
using Warehouse.Api.Models;
using Warehouse.Api.Services;

namespace Warehouse.Tests;

public class PaymentServiceTests
{
    private const string WebhookSecret = "test_webhook_secret";

    [Fact]
    public async Task HandleWebhookAsync_confirms_booking_when_payment_is_captured()
    {
        await using var db = CreateDb();
        var payment = SeedPendingPayment(db);
        await db.SaveChangesAsync();
        var body = CapturedWebhook(payment.RazorpayOrderId, "pay_123", 2100000);

        var result = await CreateService(db).HandleWebhookAsync(
            body,
            SignWebhook(body),
            "evt_1");

        var saved = await db.Payments.Include(p => p.Booking).SingleAsync();
        Assert.True(result.Success);
        Assert.Equal("Confirmed", result.Status);
        Assert.Equal(PaymentStatus.Paid, saved.Status);
        Assert.Equal("pay_123", saved.RazorpayPaymentId);
        Assert.Equal(BookingStatus.Confirmed, saved.Booking.Status);
        Assert.Null(saved.Booking.HoldExpiresAt);
    }

    [Fact]
    public async Task HandleWebhookAsync_rejects_invalid_signature_and_leaves_booking_unchanged()
    {
        await using var db = CreateDb();
        var payment = SeedPendingPayment(db);
        await db.SaveChangesAsync();
        var body = CapturedWebhook(payment.RazorpayOrderId, "pay_123", 2100000);

        var result = await CreateService(db).HandleWebhookAsync(body, "bad-signature", "evt_1");

        var saved = await db.Payments.Include(p => p.Booking).SingleAsync();
        Assert.False(result.Success);
        Assert.Equal(400, result.StatusCode);
        Assert.Equal(PaymentStatus.Created, saved.Status);
        Assert.Equal(BookingStatus.PendingPayment, saved.Booking.Status);
    }

    [Fact]
    public async Task HandleWebhookAsync_is_idempotent_for_duplicate_paid_events()
    {
        await using var db = CreateDb();
        var payment = SeedPendingPayment(db);
        payment.Status = PaymentStatus.Paid;
        payment.RazorpayPaymentId = "pay_123";
        payment.Booking.Status = BookingStatus.Confirmed;
        payment.Booking.HoldExpiresAt = null;
        await db.SaveChangesAsync();
        var body = CapturedWebhook(payment.RazorpayOrderId, "pay_123", 2100000);

        var result = await CreateService(db).HandleWebhookAsync(
            body,
            SignWebhook(body),
            "evt_duplicate");

        var saved = await db.Payments.Include(p => p.Booking).SingleAsync();
        Assert.True(result.Success);
        Assert.Equal("AlreadyConfirmed", result.Status);
        Assert.Equal(PaymentStatus.Paid, saved.Status);
        Assert.Equal(BookingStatus.Confirmed, saved.Booking.Status);
    }

    [Fact]
    public async Task HandleWebhookAsync_records_failed_payment_without_confirming_booking()
    {
        await using var db = CreateDb();
        var payment = SeedPendingPayment(db);
        await db.SaveChangesAsync();
        var body = FailedWebhook(payment.RazorpayOrderId, "pay_failed");

        var result = await CreateService(db).HandleWebhookAsync(
            body,
            SignWebhook(body),
            "evt_failed");

        var saved = await db.Payments.Include(p => p.Booking).SingleAsync();
        Assert.True(result.Success);
        Assert.Equal("FailedRecorded", result.Status);
        Assert.Equal(PaymentStatus.Failed, saved.Status);
        Assert.Equal("pay_failed", saved.RazorpayPaymentId);
        Assert.Equal(BookingStatus.PendingPayment, saved.Booking.Status);
    }

    [Fact]
    public async Task HandleWebhookAsync_marks_paid_booking_for_refund_when_hold_expired_and_dates_are_taken()
    {
        await using var db = CreateDb();
        var payment = SeedPendingPayment(db);
        payment.Booking.HoldExpiresAt = DateTime.UtcNow.AddMinutes(-1);

        var otherRenter = SeedUser(db, UserRole.Renter, "other@example.com");
        db.Bookings.Add(new Booking
        {
            WarehouseListing = payment.Booking.WarehouseListing,
            Renter = otherRenter,
            StartDate = payment.Booking.StartDate,
            EndDate = payment.Booking.EndDate,
            TotalAmount = payment.Booking.TotalAmount,
            Status = BookingStatus.Confirmed
        });
        await db.SaveChangesAsync();
        var body = CapturedWebhook(payment.RazorpayOrderId, "pay_late", 2100000);

        var result = await CreateService(db).HandleWebhookAsync(
            body,
            SignWebhook(body),
            "evt_late");

        var saved = await db.Payments.Include(p => p.Booking).SingleAsync(p => p.Id == payment.Id);
        Assert.True(result.Success);
        Assert.Equal("PaidNeedsRefund", result.Status);
        Assert.Equal(PaymentStatus.Paid, saved.Status);
        Assert.Equal("pay_late", saved.RazorpayPaymentId);
        Assert.Equal(BookingStatus.Cancelled, saved.Booking.Status);
        Assert.Null(saved.Booking.HoldExpiresAt);
    }

    private static AppDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning))
            .Options;

        return new AppDbContext(options);
    }

    private static PaymentService CreateService(AppDbContext db)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Razorpay:KeyId"] = "rzp_test_key",
                ["Razorpay:KeySecret"] = "checkout_secret",
                ["Razorpay:WebhookSecret"] = WebhookSecret
            })
            .Build();

        return new PaymentService(db, new HttpClient(), config, NullLogger<PaymentService>.Instance);
    }

    private static Payment SeedPendingPayment(AppDbContext db)
    {
        var owner = SeedUser(db, UserRole.Owner, "owner@example.com");
        var renter = SeedUser(db, UserRole.Renter, "renter@example.com");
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
            StartDate = new DateOnly(2027, 2, 1),
            EndDate = new DateOnly(2027, 2, 15),
            TotalAmount = 21000m,
            Status = BookingStatus.PendingPayment,
            HoldExpiresAt = DateTime.UtcNow.AddMinutes(10)
        };

        var payment = new Payment
        {
            Booking = booking,
            RazorpayOrderId = $"order_{Guid.NewGuid():N}",
            Amount = booking.TotalAmount,
            Status = PaymentStatus.Created
        };

        db.Payments.Add(payment);
        return payment;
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

    private static string CapturedWebhook(string orderId, string paymentId, long amountInPaise) =>
        $$"""
        {
          "entity": "event",
          "event": "payment.captured",
          "payload": {
            "payment": {
              "entity": {
                "id": "{{paymentId}}",
                "order_id": "{{orderId}}",
                "amount": {{amountInPaise}},
                "status": "captured"
              }
            }
          }
        }
        """;

    private static string FailedWebhook(string orderId, string paymentId) =>
        $$"""
        {
          "entity": "event",
          "event": "payment.failed",
          "payload": {
            "payment": {
              "entity": {
                "id": "{{paymentId}}",
                "order_id": "{{orderId}}",
                "status": "failed"
              }
            }
          }
        }
        """;

    private static string SignWebhook(string body)
    {
        var key = Encoding.UTF8.GetBytes(WebhookSecret);
        var data = Encoding.UTF8.GetBytes(body);
        return Convert.ToHexString(HMACSHA256.HashData(key, data)).ToLowerInvariant();
    }
}
