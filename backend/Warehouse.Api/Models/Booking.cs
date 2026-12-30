namespace Warehouse.Api.Models;

public class Booking
{
    public int Id { get; set; }
    public int WarehouseListingId { get; set; }
    public WarehouseListing WarehouseListing { get; set; } = null!;
    public int RenterId { get; set; }
    public User Renter { get; set; } = null!;

    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public decimal GrossAmount { get; set; }
    public decimal PlatformFeeAmount { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal OwnerPayoutAmount { get; set; }
    public decimal PlatformNetAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public int? CouponId { get; set; }
    public Coupon? Coupon { get; set; }
    public string? CouponCode { get; set; }
    public BookingStatus Status { get; set; } = BookingStatus.PendingPayment;
    public DateTime? HoldExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public bool IsChatFrozen { get; set; }
    public DateTime? ChatFrozenAt { get; set; }
    public int? ChatFrozenById { get; set; }
    public User? ChatFrozenBy { get; set; }
    public string? ChatFreezeReason { get; set; }

    public List<Payment> Payments { get; set; } = new();
    public List<BookingMessage> Messages { get; set; } = new();
    public Review? Review { get; set; }
}
