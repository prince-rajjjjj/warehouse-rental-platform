using System.ComponentModel.DataAnnotations;
using Warehouse.Api.Models;
using Warehouse.Api.Validation;

namespace Warehouse.Api.Dtos;

[CoordinatesTogether(ErrorMessage = "Latitude and longitude must be provided together.")]
public class WarehouseRequest
{
    [Required, StringLength(200, MinimumLength = 5)]
    public string Title { get; set; } = string.Empty;

    [Required, StringLength(4000, MinimumLength = 20)]
    public string Description { get; set; } = string.Empty;

    [Required, StringLength(100)]
    public string City { get; set; } = string.Empty;

    [StringLength(100)]
    public string? State { get; set; }

    [RegularExpression(@"^\d{6}$", ErrorMessage = "PIN code must be 6 digits.")]
    public string? PostalCode { get; set; }

    [StringLength(160)]
    public string? Locality { get; set; }

    [StringLength(200)]
    public string? Landmark { get; set; }

    [Required, StringLength(500)]
    public string Address { get; set; } = string.Empty;

    [Range(-90, 90)]
    public double? Latitude { get; set; }

    [Range(-180, 180)]
    public double? Longitude { get; set; }

    [Range(1, 10_000_000)]
    public int SizeSqFt { get; set; }

    [Range(typeof(decimal), "1", "100000000")]
    public decimal PricePerMonth { get; set; }

    public WarehouseType Type { get; set; } = WarehouseType.Dry;

    [StringLength(1000)]
    public string? Amenities { get; set; }
}

public class WarehouseDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string? State { get; set; }
    public string? PostalCode { get; set; }
    public string? Locality { get; set; }
    public string? Landmark { get; set; }
    public string Address { get; set; } = string.Empty;
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public int SizeSqFt { get; set; }
    public decimal PricePerMonth { get; set; }
    public WarehouseType Type { get; set; }
    public string? Amenities { get; set; }
    public ListingStatus Status { get; set; }
    public bool IsFeatured { get; set; }
    public DateTime? FeaturedUntil { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<string> ImageUrls { get; set; } = new();
    public List<ImageDto> Images { get; set; } = new();
    public List<WarehouseDocumentDto> Documents { get; set; } = new();
}

public class ImageDto
{
    public int Id { get; set; }
    public string Url { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int DisplayOrder { get; set; }
    public bool IsCover { get; set; }
}

public class ImageOrderDto
{
    public int Id { get; set; }
    public int DisplayOrder { get; set; }
}

public class ReorderImagesRequest
{
    public List<ImageOrderDto> Images { get; set; } = new();
}

public class CoverImageRequest
{
    public int ImageId { get; set; }
}

public class WarehouseDocumentDto
{
    public int Id { get; set; }
    public WarehouseDocumentType Type { get; set; }
    public string TypeLabel { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string OriginalFileName { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateOnly? ExpiresOn { get; set; }
    public DateTime UploadedAt { get; set; }
    public bool IsExpired { get; set; }
}

public class UploadWarehouseDocumentRequest
{
    public WarehouseDocumentType Type { get; set; } = WarehouseDocumentType.OtherCompliance;
    public string? Title { get; set; }
    public DateOnly? ExpiresOn { get; set; }
    public IFormFile File { get; set; } = null!;
}
