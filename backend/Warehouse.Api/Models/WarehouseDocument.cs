namespace Warehouse.Api.Models;

public class WarehouseDocument
{
    public int Id { get; set; }
    public int WarehouseListingId { get; set; }
    public WarehouseListing WarehouseListing { get; set; } = null!;
    public WarehouseDocumentType Type { get; set; } = WarehouseDocumentType.OtherCompliance;
    public WarehouseDocumentStatus Status { get; set; } = WarehouseDocumentStatus.Draft;
    public string Title { get; set; } = string.Empty;
    public string OriginalFileName { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public DateOnly? ExpiresOn { get; set; }
    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;
}
