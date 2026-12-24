namespace Warehouse.Api.Dtos;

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