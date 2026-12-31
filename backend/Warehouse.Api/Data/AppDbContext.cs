using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Models;

namespace Warehouse.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<WarehouseListing> WarehouseListings => Set<WarehouseListing>();
    public DbSet<WarehouseImage> WarehouseImages => Set<WarehouseImage>();
    public DbSet<WarehouseDocument> WarehouseDocuments => Set<WarehouseDocument>();
    public DbSet<BlockedDate> BlockedDates => Set<BlockedDate>();
    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<Coupon> Coupons => Set<Coupon>();
    public DbSet<Review> Reviews => Set<Review>();
    public DbSet<BookingMessage> BookingMessages => Set<BookingMessage>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<AuthEmailToken> AuthEmailTokens => Set<AuthEmailToken>();
    public DbSet<SavedWarehouse> SavedWarehouses => Set<SavedWarehouse>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>(e =>
        {
            e.HasIndex(u => u.Email).IsUnique();
            e.Property(u => u.Name).HasMaxLength(100);
            e.Property(u => u.Email).HasMaxLength(200);
            e.Property(u => u.Role).HasConversion<string>().HasMaxLength(20);
        });

        b.Entity<WarehouseListing>(e =>
        {
            e.Property(w => w.Title).HasMaxLength(200);
            e.Property(w => w.City).HasMaxLength(100);
            e.Property(w => w.State).HasMaxLength(100);
            e.Property(w => w.PostalCode).HasMaxLength(6);
            e.Property(w => w.Locality).HasMaxLength(160);
            e.Property(w => w.Landmark).HasMaxLength(200);
            e.Property(w => w.PricePerMonth).HasPrecision(12, 2);
            e.Property(w => w.Type).HasConversion<string>().HasMaxLength(20);
            e.Property(w => w.Status).HasConversion<string>().HasMaxLength(20);
            e.HasIndex(w => new { w.City, w.Status });
            e.HasIndex(w => new { w.Status, w.IsFeatured, w.FeaturedUntil });

            e.HasOne(w => w.Owner)
             .WithMany(u => u.Warehouses)
             .HasForeignKey(w => w.OwnerId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<WarehouseImage>(e =>
        {
            e.Property(i => i.Status).HasConversion<string>().HasMaxLength(20);
            e.HasIndex(i => new { i.WarehouseListingId, i.Status });
            e.HasIndex(i => new { i.WarehouseListingId, i.DisplayOrder });

            e.HasOne(i => i.WarehouseListing)
             .WithMany(w => w.Images)
             .HasForeignKey(i => i.WarehouseListingId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<WarehouseDocument>(e =>
        {
            e.Property(d => d.Type).HasConversion<string>().HasMaxLength(40);
            e.Property(d => d.Status).HasConversion<string>().HasMaxLength(20);
            e.Property(d => d.Title).HasMaxLength(160);
            e.Property(d => d.OriginalFileName).HasMaxLength(260);
            e.HasIndex(d => new { d.WarehouseListingId, d.Status });
            e.HasIndex(d => new { d.WarehouseListingId, d.Type });

            e.HasOne(d => d.WarehouseListing)
             .WithMany(w => w.Documents)
             .HasForeignKey(d => d.WarehouseListingId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<BlockedDate>(e =>
        {
            e.HasOne(d => d.WarehouseListing)
             .WithMany(w => w.BlockedDates)
             .HasForeignKey(d => d.WarehouseListingId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<Booking>(e =>
        {
            e.Property(x => x.GrossAmount).HasPrecision(12, 2);
            e.Property(x => x.PlatformFeeAmount).HasPrecision(12, 2);
            e.Property(x => x.DiscountAmount).HasPrecision(12, 2);
            e.Property(x => x.OwnerPayoutAmount).HasPrecision(12, 2);
            e.Property(x => x.PlatformNetAmount).HasPrecision(12, 2);
            e.Property(x => x.TotalAmount).HasPrecision(12, 2);
            e.Property(x => x.CouponCode).HasMaxLength(40);
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
            e.Property(x => x.ChatFreezeReason).HasMaxLength(500);
            e.HasIndex(x => x.CouponId);
            e.HasIndex(x => new { x.WarehouseListingId, x.StartDate, x.EndDate });

            e.HasOne(x => x.WarehouseListing)
             .WithMany(w => w.Bookings)
             .HasForeignKey(x => x.WarehouseListingId)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasOne(x => x.Renter)
             .WithMany(u => u.Bookings)
             .HasForeignKey(x => x.RenterId)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasOne(x => x.ChatFrozenBy)
             .WithMany()
             .HasForeignKey(x => x.ChatFrozenById)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasOne(x => x.Coupon)
             .WithMany(c => c.Bookings)
             .HasForeignKey(x => x.CouponId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<Coupon>(e =>
        {
            e.Property(c => c.Code).HasMaxLength(40);
            e.Property(c => c.Description).HasMaxLength(240);
            e.Property(c => c.DiscountType).HasConversion<string>().HasMaxLength(20);
            e.Property(c => c.Value).HasPrecision(12, 2);
            e.Property(c => c.MinBookingAmount).HasPrecision(12, 2);
            e.HasIndex(c => c.Code).IsUnique();
            e.HasIndex(c => new { c.IsActive, c.ValidUntil });
        });

        b.Entity<Payment>(e =>
        {
            e.Property(p => p.Amount).HasPrecision(12, 2);
            e.Property(p => p.Status).HasConversion<string>().HasMaxLength(20);
            e.HasOne(p => p.Booking)
             .WithMany(x => x.Payments)
             .HasForeignKey(p => p.BookingId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<BookingMessage>(e =>
        {
            e.Property(m => m.Message).HasMaxLength(2000);
            e.Property(m => m.ReportReason).HasMaxLength(500);
            e.Property(m => m.ModerationNote).HasMaxLength(500);
            e.HasIndex(m => new { m.BookingId, m.CreatedAt });
            e.HasIndex(m => new { m.BookingId, m.SenderId, m.ReadAt });
            e.HasIndex(m => new { m.IsReported, m.ReviewedAt });

            e.HasOne(m => m.Booking)
             .WithMany(bk => bk.Messages)
             .HasForeignKey(m => m.BookingId)
             .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(m => m.Sender)
             .WithMany()
             .HasForeignKey(m => m.SenderId)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasOne(m => m.ReportedBy)
             .WithMany()
             .HasForeignKey(m => m.ReportedById)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasOne(m => m.HiddenBy)
             .WithMany()
             .HasForeignKey(m => m.HiddenById)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasOne(m => m.ReviewedBy)
             .WithMany()
             .HasForeignKey(m => m.ReviewedById)
             .OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<Review>(e =>
        {
            e.Property(r => r.OwnerReply).HasMaxLength(1000);
            e.HasIndex(r => r.BookingId).IsUnique();   // one review per booking

            e.HasOne(r => r.Booking)
             .WithOne(x => x.Review)
             .HasForeignKey<Review>(r => r.BookingId)
             .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(r => r.WarehouseListing)
             .WithMany(w => w.Reviews)
             .HasForeignKey(r => r.WarehouseListingId)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasOne(r => r.Renter)
             .WithMany()
             .HasForeignKey(r => r.RenterId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<RefreshToken>(e =>
        {
            e.Property(t => t.TokenHash).HasMaxLength(128);
            e.Property(t => t.SessionId).HasMaxLength(64);
            e.HasIndex(t => t.TokenHash).IsUnique();
            e.HasIndex(t => new { t.UserId, t.SessionId });

            e.HasOne(t => t.User)
             .WithMany(u => u.RefreshTokens)
             .HasForeignKey(t => t.UserId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<AuthEmailToken>(e =>
        {
            e.Property(t => t.Purpose).HasConversion<string>().HasMaxLength(40);
            e.Property(t => t.TokenHash).HasMaxLength(128);
            e.HasIndex(t => t.TokenHash).IsUnique();
            e.HasIndex(t => new { t.UserId, t.Purpose });

            e.HasOne(t => t.User)
             .WithMany(u => u.AuthEmailTokens)
             .HasForeignKey(t => t.UserId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<SavedWarehouse>(e =>
        {
            e.HasKey(s => new { s.UserId, s.WarehouseListingId });
            e.HasIndex(s => new { s.WarehouseListingId, s.UserId });

            e.HasOne(s => s.User)
             .WithMany(u => u.SavedWarehouses)
             .HasForeignKey(s => s.UserId)
             .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(s => s.WarehouseListing)
             .WithMany(w => w.SavedByUsers)
             .HasForeignKey(s => s.WarehouseListingId)
             .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
