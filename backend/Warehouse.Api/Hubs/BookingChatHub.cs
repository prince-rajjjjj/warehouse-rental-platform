using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Warehouse.Api.Dtos;
using Warehouse.Api.Services;

namespace Warehouse.Api.Hubs;

[Authorize(Roles = "Renter,Owner")]
public class BookingChatHub : Hub
{
    private readonly BookingChatService _chat;

    public BookingChatHub(BookingChatService chat) => _chat = chat;

    public async Task JoinBooking(int bookingId)
    {
        var userId = CurrentUserId();
        if (userId is null)
            throw new HubException("You must be signed in.");

        var participant = await _chat.GetParticipantAsync(bookingId, userId.Value, Context.ConnectionAborted);
        if (participant is null)
            throw new HubException("This booking chat was not found.");

        await Groups.AddToGroupAsync(Context.ConnectionId, GroupName(bookingId), Context.ConnectionAborted);

        var read = await _chat.MarkReadAsync(bookingId, userId.Value, Context.ConnectionAborted);
        if (read is not null && read.MessageIds.Count > 0)
            await Clients.Group(GroupName(bookingId)).SendAsync("ReceiveMessagesRead", read, Context.ConnectionAborted);
    }

    public Task LeaveBooking(int bookingId) =>
        Groups.RemoveFromGroupAsync(Context.ConnectionId, GroupName(bookingId), Context.ConnectionAborted);

    public async Task SendMessage(int bookingId, string message)
    {
        var userId = CurrentUserId();
        if (userId is null)
            throw new HubException("You must be signed in.");

        try
        {
            var saved = await _chat.SaveMessageAsync(bookingId, userId.Value, message, Context.ConnectionAborted);
            if (saved is null)
                throw new HubException("This booking chat was not found.");

            await Clients.Group(GroupName(bookingId)).SendAsync("ReceiveBookingMessage", saved, Context.ConnectionAborted);
        }
        catch (ArgumentException ex)
        {
            throw new HubException(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            throw new HubException(ex.Message);
        }
    }

    public async Task MarkRead(int bookingId)
    {
        var userId = CurrentUserId();
        if (userId is null)
            throw new HubException("You must be signed in.");

        var read = await _chat.MarkReadAsync(bookingId, userId.Value, Context.ConnectionAborted);
        if (read is null)
            throw new HubException("This booking chat was not found.");

        if (read.MessageIds.Count > 0)
            await Clients.Group(GroupName(bookingId)).SendAsync("ReceiveMessagesRead", read, Context.ConnectionAborted);
    }

    public async Task Typing(int bookingId, bool isTyping)
    {
        var userId = CurrentUserId();
        if (userId is null)
            throw new HubException("You must be signed in.");

        var participant = await _chat.GetParticipantAsync(bookingId, userId.Value, Context.ConnectionAborted);
        if (participant is null)
            throw new HubException("This booking chat was not found.");

        var name = Context.User?.FindFirstValue(ClaimTypes.Name) ?? "User";
        await Clients.OthersInGroup(GroupName(bookingId)).SendAsync(
            "ReceiveTyping",
            new BookingTypingDto
            {
                BookingId = bookingId,
                UserId = userId.Value,
                UserName = name,
                IsTyping = isTyping
            },
            Context.ConnectionAborted);
    }

    private int? CurrentUserId()
    {
        var idText = Context.User?.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(idText, out var id) ? id : null;
    }

    public static string GroupName(int bookingId) => $"booking-{bookingId}";
}
