using System.ComponentModel.DataAnnotations;

namespace Warehouse.Api.Dtos;

public class ReviewRequest
{
    [Range(1, 5)]
    public int Rating { get; set; }

    [StringLength(1000)]
    public string? Comment { get; set; }
}

public class ReviewDto
{
    public int Id { get; set; }
    public int Rating { get; set; }
    public string? Comment { get; set; }
    public string ReviewerName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public string? OwnerReply { get; set; }
    public DateTime? OwnerReplyAt { get; set; }
}

public class OwnerReviewReplyRequest
{
    [StringLength(1000)]
    public string? Reply { get; set; }
}
