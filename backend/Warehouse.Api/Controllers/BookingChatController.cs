using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Warehouse.Api.Dtos;
using Warehouse.Api.Services;

namespace Warehouse.Api.Controllers;

[ApiController]
[Route("bookings/{bookingId:int}/messages")]
[Authorize(Roles = "Renter,Owner")]
public class BookingChatController : ControllerBase
{
    private readonly BookingChatService _chat;

    public BookingChatController(BookingChatService chat) => _chat = chat;

    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public async Task<ActionResult<List<BookingChatMessageDto>>> GetMessages(int bookingId)
    {
        var messages = await _chat.GetMessagesAsync(bookingId, CurrentUserId, HttpContext.RequestAborted);
        return messages is null ? NotFound() : Ok(messages);
    }

    [HttpPost("{messageId:int}/report")]
    public async Task<IActionResult> ReportMessage(
        int bookingId,
        int messageId,
        ReportBookingMessageRequest req)
    {
        try
        {
            var reported = await _chat.ReportMessageAsync(
                bookingId,
                messageId,
                CurrentUserId,
                req.Reason,
                HttpContext.RequestAborted);

            return reported is null ? NotFound() : NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
}
