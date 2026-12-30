using System.ComponentModel.DataAnnotations;
using Warehouse.Api.Validation;

namespace Warehouse.Api.Dtos;

[DateRange(nameof(StartDate), nameof(EndDate), ErrorMessage = "End date must be after start date.")]
public class CreateBookingRequest
{
    [Range(1, int.MaxValue)]
    public int WarehouseId { get; set; }

    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }

    [MaxLength(40)]
    public string? CouponCode { get; set; }
}

[DateRange(nameof(StartDate), nameof(EndDate), ErrorMessage = "End date must be after start date.")]
public class CouponPreviewRequest
{
    [Range(1, int.MaxValue)]
    public int WarehouseId { get; set; }

    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }

    [Required]
    [MaxLength(40)]
    public string CouponCode { get; set; } = string.Empty;
}

public class CouponPreviewDto
{
    public string CouponCode { get; set; } = string.Empty;
    public string DiscountType { get; set; } = string.Empty;
    public decimal Value { get; set; }
    public decimal GrossAmount { get; set; }
    public decimal PlatformFeeAmount { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal OwnerPayoutAmount { get; set; }
    public decimal PlatformNetAmount { get; set; }
    public string Message { get; set; } = string.Empty;
}

public class BookingDto
{
    public int Id { get; set; }
    public string ReceiptNumber { get; set; } = string.Empty;
    public int WarehouseId { get; set; }
    public string WarehouseTitle { get; set; } = string.Empty;
    public string WarehouseCity { get; set; } = string.Empty;
    public int RenterId { get; set; }
    public string? RenterName { get; set; }
    public string? RenterEmail { get; set; }
    public string? RenterPhone { get; set; }
    public int OwnerId { get; set; }
    public string? OwnerName { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public int Days { get; set; }
    public decimal GrossAmount { get; set; }
    public decimal PlatformFeeAmount { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal OwnerPayoutAmount { get; set; }
    public decimal PlatformNetAmount { get; set; }
    public string? CouponCode { get; set; }
    public decimal TotalAmount { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime? HoldExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public bool CanReview { get; set; }
    public int? ReviewRating { get; set; }
    public string? ReviewComment { get; set; }
    public DateTime? ReviewCreatedAt { get; set; }
    public string? ReviewOwnerReply { get; set; }
    public DateTime? ReviewOwnerReplyAt { get; set; }
    public int UnreadMessageCount { get; set; }
    public bool ChatFrozen { get; set; }
    public string? ChatFreezeReason { get; set; }
}

public class UnavailableRange
{
    public DateOnly Start { get; set; }
    public DateOnly End { get; set; }   // exclusive
}
