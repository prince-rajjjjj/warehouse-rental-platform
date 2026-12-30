using System.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Warehouse.Api.Data;
using Warehouse.Api.Dtos;
using Warehouse.Api.Models;

namespace Warehouse.Api.Services;

public class BookingResult
{
    public Booking? Booking { get; init; }
    public int StatusCode { get; init; }
    public string? Error { get; init; }

    public static BookingResult Ok(Booking b) => new() { Booking = b, StatusCode = 201 };
    public static BookingResult Fail(int code, string message) => new() { StatusCode = code, Error = message };
}

public class BookingService
{
    public static readonly TimeSpan HoldDuration = TimeSpan.FromMinutes(15);
    public const decimal PlatformCommissionRate = 0.10m;

    private readonly AppDbContext _db;

    public BookingService(AppDbContext db) => _db = db;

    public async Task<BookingResult> CreateAsync(
        int renterId,
        int warehouseId,
        DateOnly start,
        DateOnly end,
        string? couponCode = null)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        if (start < today)
            return BookingResult.Fail(400, "The start date can't be in the past.");

        if (end <= start)
            return BookingResult.Fail(400, "The end date must be after the start date.");

        var days = BookingRules.Days(start, end);
        if (days < BookingRules.MinDays)
            return BookingResult.Fail(400, $"The minimum booking is {BookingRules.MinDays} days.");
        if (days > BookingRules.MaxDays)
            return BookingResult.Fail(400, $"The maximum booking is {BookingRules.MaxDays} days.");

        try
        {
            await using var tx = await _db.Database.BeginTransactionAsync(IsolationLevel.Serializable);

            var warehouse = await _db.WarehouseListings
                .AsNoTracking()
                .FirstOrDefaultAsync(w => w.Id == warehouseId && w.Status == ListingStatus.Approved);

            if (warehouse is null)
                return BookingResult.Fail(404, "This warehouse was not found.");

            var now = DateTime.UtcNow;

            var hasBookingConflict = await _db.Bookings.AnyAsync(b =>
                b.WarehouseListingId == warehouseId
                && (b.Status == BookingStatus.Confirmed
                    || b.Status == BookingStatus.Pending
                    || (b.Status == BookingStatus.PendingPayment && b.HoldExpiresAt > now))
                && b.StartDate < end
                && b.EndDate > start);

            if (hasBookingConflict)
                return BookingResult.Fail(409, "These dates are no longer available.");

            // Blocked dates are inclusive on both ends.
            var isBlocked = await _db.BlockedDates.AnyAsync(d =>
                d.WarehouseListingId == warehouseId
                && d.StartDate < end
                && d.EndDate >= start);

            if (isBlocked)
                return BookingResult.Fail(409, "The owner has blocked some of these dates.");

            var quote = await BuildQuoteAsync(
                renterId,
                warehouse.PricePerMonth,
                days,
                couponCode,
                now);
            if (quote.Error is not null)
                return BookingResult.Fail(400, quote.Error);

            var booking = new Booking
            {
                WarehouseListingId = warehouseId,
                RenterId = renterId,
                StartDate = start,
                EndDate = end,
                GrossAmount = quote.GrossAmount,
                PlatformFeeAmount = quote.PlatformFeeAmount,
                DiscountAmount = quote.DiscountAmount,
                OwnerPayoutAmount = quote.OwnerPayoutAmount,
                PlatformNetAmount = quote.PlatformNetAmount,
                TotalAmount = quote.TotalAmount,
                CouponId = quote.Coupon?.Id,
                CouponCode = quote.Coupon?.Code,
                Status = BookingStatus.PendingPayment,
                HoldExpiresAt = now.Add(HoldDuration)
            };

            _db.Bookings.Add(booking);
            await _db.SaveChangesAsync();
            await tx.CommitAsync();

            return BookingResult.Ok(booking);
        }
        catch (Exception ex) when (IsSerializationFailure(ex))
        {
            return BookingResult.Fail(409, "Someone else just booked these dates. Please try again.");
        }
    }

    public async Task<CouponPreviewDto?> PreviewCouponAsync(
        int renterId,
        int warehouseId,
        DateOnly start,
        DateOnly end,
        string couponCode)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        if (start < today || end <= start) return null;

        var days = BookingRules.Days(start, end);
        if (days < BookingRules.MinDays || days > BookingRules.MaxDays) return null;

        var warehouse = await _db.WarehouseListings
            .AsNoTracking()
            .FirstOrDefaultAsync(w => w.Id == warehouseId && w.Status == ListingStatus.Approved);
        if (warehouse is null) return null;

        var quote = await BuildQuoteAsync(renterId, warehouse.PricePerMonth, days, couponCode, DateTime.UtcNow);
        if (quote.Coupon is null || quote.Error is not null) return null;

        return new CouponPreviewDto
        {
            CouponCode = quote.Coupon.Code,
            DiscountType = quote.Coupon.DiscountType.ToString(),
            Value = quote.Coupon.Value,
            GrossAmount = quote.GrossAmount,
            PlatformFeeAmount = quote.PlatformFeeAmount,
            DiscountAmount = quote.DiscountAmount,
            TotalAmount = quote.TotalAmount,
            OwnerPayoutAmount = quote.OwnerPayoutAmount,
            PlatformNetAmount = quote.PlatformNetAmount,
            Message = "Discount applied from GodownHub platform margin. Owner payout is protected."
        };
    }

    private async Task<PricingQuote> BuildQuoteAsync(
        int renterId,
        decimal pricePerMonth,
        int days,
        string? couponCode,
        DateTime now)
    {
        var grossAmount = Money(BookingRules.CalculateTotal(pricePerMonth, days));
        var platformFee = Money(grossAmount * PlatformCommissionRate);
        var discount = 0m;
        Coupon? coupon = null;

        var normalized = NormalizeCouponCode(couponCode);
        if (normalized is not null)
        {
            coupon = await _db.Coupons.FirstOrDefaultAsync(c => c.Code == normalized);
            if (coupon is null || !coupon.IsActive)
                return PricingQuote.Fail(grossAmount, platformFee, "This coupon is not active.");

            if (coupon.ValidFrom is not null && coupon.ValidFrom > now)
                return PricingQuote.Fail(grossAmount, platformFee, "This coupon is not active yet.");

            if (coupon.ValidUntil is not null && coupon.ValidUntil < now)
                return PricingQuote.Fail(grossAmount, platformFee, "This coupon has expired.");

            if (coupon.MinBookingAmount is not null && grossAmount < coupon.MinBookingAmount)
                return PricingQuote.Fail(grossAmount, platformFee, $"This coupon needs a booking of at least {coupon.MinBookingAmount:0}.");

            var activeStatuses = new[] { BookingStatus.PendingPayment, BookingStatus.Confirmed, BookingStatus.Completed };
            var usedQuery = _db.Bookings.Where(b =>
                b.CouponId == coupon.Id
                && activeStatuses.Contains(b.Status)
                && (b.Status != BookingStatus.PendingPayment || b.HoldExpiresAt > now));

            if (coupon.MaxUses is not null && await usedQuery.CountAsync() >= coupon.MaxUses)
                return PricingQuote.Fail(grossAmount, platformFee, "This coupon has reached its usage limit.");

            if (coupon.MaxUsesPerUser is not null
                && await usedQuery.CountAsync(b => b.RenterId == renterId) >= coupon.MaxUsesPerUser)
                return PricingQuote.Fail(grossAmount, platformFee, "You have already used this coupon.");

            var requestedDiscount = coupon.DiscountType == CouponDiscountType.Percentage
                ? Money(grossAmount * (coupon.Value / 100m))
                : Money(coupon.Value);

            discount = Math.Min(requestedDiscount, platformFee);
        }

        return PricingQuote.Ok(grossAmount, platformFee, discount, coupon);
    }

    private static decimal Money(decimal amount) =>
        Math.Round(amount, 2, MidpointRounding.AwayFromZero);

    private static string? NormalizeCouponCode(string? code)
    {
        var trimmed = code?.Trim();
        return string.IsNullOrWhiteSpace(trimmed) ? null : trimmed.ToUpperInvariant();
    }

    // PostgreSQL error 40001 = the transaction lost a race with another one.
    private static bool IsSerializationFailure(Exception ex) =>
        (ex is PostgresException pg && pg.SqlState == "40001")
        || (ex.InnerException is PostgresException inner && inner.SqlState == "40001");

    private sealed class PricingQuote
    {
        public decimal GrossAmount { get; init; }
        public decimal PlatformFeeAmount { get; init; }
        public decimal DiscountAmount { get; init; }
        public decimal OwnerPayoutAmount => Money(GrossAmount - PlatformFeeAmount);
        public decimal PlatformNetAmount => Money(PlatformFeeAmount - DiscountAmount);
        public decimal TotalAmount => Money(GrossAmount - DiscountAmount);
        public Coupon? Coupon { get; init; }
        public string? Error { get; init; }

        public static PricingQuote Ok(decimal gross, decimal fee, decimal discount, Coupon? coupon) => new()
        {
            GrossAmount = gross,
            PlatformFeeAmount = fee,
            DiscountAmount = discount,
            Coupon = coupon
        };

        public static PricingQuote Fail(decimal gross, decimal fee, string error) => new()
        {
            GrossAmount = gross,
            PlatformFeeAmount = fee,
            Error = error
        };
    }
}
