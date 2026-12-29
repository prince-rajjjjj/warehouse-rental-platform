namespace Warehouse.Api.Models;

public class User
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public bool PhoneVerified { get; set; }
    public DateTime? PhoneVerifiedAt { get; set; }
    public UserRole Role { get; set; } = UserRole.Renter;
    public bool IsBlocked { get; set; }
    public bool EmailVerified { get; set; }
    public DateTime? EmailVerifiedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<WarehouseListing> Warehouses { get; set; } = new();
    public List<Booking> Bookings { get; set; } = new();
    public List<RefreshToken> RefreshTokens { get; set; } = new();
    public List<AuthEmailToken> AuthEmailTokens { get; set; } = new();
    public List<SavedWarehouse> SavedWarehouses { get; set; } = new();
}
