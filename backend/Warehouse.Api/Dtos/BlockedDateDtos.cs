using Warehouse.Api.Validation;

namespace Warehouse.Api.Dtos;

[DateRange(nameof(StartDate), nameof(EndDate), endExclusive: false, ErrorMessage = "Last day must be on or after the first day.")]
public class BlockedDateRequest
{
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
}

public class BlockedDateDto
{
    public int Id { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
}
