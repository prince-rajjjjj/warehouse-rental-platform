namespace Warehouse.Api.Models;

public class SavedWarehouse
{
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public int WarehouseListingId { get; set; }
    public WarehouseListing WarehouseListing { get; set; } = null!;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
