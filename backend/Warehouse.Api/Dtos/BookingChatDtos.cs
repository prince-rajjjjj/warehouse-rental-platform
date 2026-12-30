using System.ComponentModel.DataAnnotations;

namespace Warehouse.Api.Dtos;

public class SendBookingMessageRequest
{
    [Required]
    [MaxLength(2000)]
    public string Message { get; set; } = string.Empty;
}

public class BookingChatMessageDto
{
    public int Id { get; set; }
    public int BookingId { get; set; }
    public int SenderId { get; set; }
    public string SenderName { get; set; } = string.Empty;
    public string SenderRole { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? DeliveredAt { get; set; }
    public DateTime? ReadAt { get; set; }
    public bool IsHidden { get; set; }
    public bool IsReported { get; set; }
}

public class ReportBookingMessageRequest
{
    [MaxLength(500)]
    public string? Reason { get; set; }
}

public class ModerateBookingMessageRequest
{
    public bool Hide { get; set; }

    [MaxLength(500)]
    public string? Note { get; set; }
}

public class FreezeBookingChatRequest
{
    [MaxLength(500)]
    public string? Reason { get; set; }
}

public class AdminChatReportDto
{
    public int MessageId { get; set; }
    public int BookingId { get; set; }
    public string WarehouseTitle { get; set; } = string.Empty;
    public string WarehouseCity { get; set; } = string.Empty;
    public int SenderId { get; set; }
    public string SenderName { get; set; } = string.Empty;
    public string SenderRole { get; set; } = string.Empty;
    public int? ReportedById { get; set; }
    public string? ReportedByName { get; set; }
    public string? ReportReason { get; set; }
    public DateTime? ReportedAt { get; set; }
    public string Message { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public bool IsHidden { get; set; }
    public DateTime? HiddenAt { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public string? ModerationNote { get; set; }
    public bool IsAutoFlagged { get; set; }
    public bool ChatFrozen { get; set; }
    public string? ChatFreezeReason { get; set; }
}

public class BookingMessagesReadDto
{
    public int BookingId { get; set; }
    public List<int> MessageIds { get; set; } = new();
    public DateTime ReadAt { get; set; }
}

public class BookingTypingDto
{
    public int BookingId { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public bool IsTyping { get; set; }
}

public class BookingMessageModeratedDto
{
    public int Id { get; set; }
    public int BookingId { get; set; }
    public string Message { get; set; } = string.Empty;
    public bool IsHidden { get; set; }
    public bool IsReported { get; set; }
}

public class BookingChatFrozenDto
{
    public int BookingId { get; set; }
    public bool IsFrozen { get; set; }
    public string? Reason { get; set; }
}
