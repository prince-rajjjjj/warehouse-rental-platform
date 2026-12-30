namespace Warehouse.Api.Models;

public class BookingMessage
{
    public int Id { get; set; }
    public int BookingId { get; set; }
    public Booking Booking { get; set; } = null!;
    public int SenderId { get; set; }
    public User Sender { get; set; } = null!;
    public string Message { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? DeliveredAt { get; set; }
    public DateTime? ReadAt { get; set; }
    public bool IsReported { get; set; }
    public bool IsAutoFlagged { get; set; }
    public string? ReportReason { get; set; }
    public DateTime? ReportedAt { get; set; }
    public int? ReportedById { get; set; }
    public User? ReportedBy { get; set; }
    public bool IsHidden { get; set; }
    public DateTime? HiddenAt { get; set; }
    public int? HiddenById { get; set; }
    public User? HiddenBy { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public int? ReviewedById { get; set; }
    public User? ReviewedBy { get; set; }
    public string? ModerationNote { get; set; }
}
