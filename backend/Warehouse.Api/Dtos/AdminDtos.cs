using System.ComponentModel.DataAnnotations;
using Warehouse.Api.Models;

namespace Warehouse.Api.Dtos;

public class AdminWarehouseDto : WarehouseDto
{
    public string OwnerName { get; set; } = string.Empty;
    public string OwnerEmail { get; set; } = string.Empty;
    public bool ListingNeedsReview { get; set; }
    public List<ImageDto> PendingImages { get; set; } = new();
    public List<WarehouseDocumentDto> PendingDocuments { get; set; } = new();
}

public class AdminUserDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public UserRole Role { get; set; }
    public bool IsBlocked { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class BlockRequest
{
    public bool IsBlocked { get; set; }
}

public class FeatureWarehouseRequest
{
    [Range(1, 365)]
    public int Days { get; set; } = 30;
}

public class AdminStatsDto
{
    public int TotalUsers { get; set; }
    public int Owners { get; set; }
    public int Renters { get; set; }
    public int PendingListings { get; set; }
    public int ApprovedListings { get; set; }
    public int RejectedListings { get; set; }
    public int TotalBookings { get; set; }
    public int ConfirmedBookings { get; set; }
    public decimal ConfirmedAmount { get; set; }
}

public class AdminCouponDto
{
    public int Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string? Description { get; set; }
    public CouponDiscountType DiscountType { get; set; }
    public decimal Value { get; set; }
    public decimal? MinBookingAmount { get; set; }
    public int? MaxUses { get; set; }
    public int? MaxUsesPerUser { get; set; }
    public DateTime? ValidFrom { get; set; }
    public DateTime? ValidUntil { get; set; }
    public bool IsActive { get; set; }
    public int UsedCount { get; set; }
    public decimal DiscountGiven { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class AdminCouponRequest
{
    [Required]
    [MaxLength(40)]
    public string Code { get; set; } = string.Empty;

    [MaxLength(240)]
    public string? Description { get; set; }

    public CouponDiscountType DiscountType { get; set; } = CouponDiscountType.Percentage;

    [Range(0.01, 10000000)]
    public decimal Value { get; set; }

    [Range(0, 10000000)]
    public decimal? MinBookingAmount { get; set; }

    [Range(1, 1000000)]
    public int? MaxUses { get; set; }

    [Range(1, 1000000)]
    public int? MaxUsesPerUser { get; set; }

    public DateTime? ValidFrom { get; set; }
    public DateTime? ValidUntil { get; set; }
    public bool IsActive { get; set; } = true;
}

public class CouponActiveRequest
{
    public bool IsActive { get; set; }
}
