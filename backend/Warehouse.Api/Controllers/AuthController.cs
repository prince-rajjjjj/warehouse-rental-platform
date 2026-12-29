using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Data;
using Warehouse.Api.Dtos;
using Warehouse.Api.Models;
using Warehouse.Api.Services;

namespace Warehouse.Api.Controllers;

[ApiController]
[Route("auth")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly AuthSessionService _sessions;
    private readonly AuthEmailService _authEmails;

    public AuthController(AppDbContext db, AuthSessionService sessions, AuthEmailService authEmails)
    {
        _db = db;
        _sessions = sessions;
        _authEmails = authEmails;
    }

    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest req)
    {
        if (req.Role == UserRole.Admin)
            return BadRequest(new { message = "You can register only as Renter or Owner." });

        var email = req.Email.Trim().ToLowerInvariant();

        if (await _db.Users.AnyAsync(u => u.Email == email))
            return Conflict(new { message = "This email is already registered." });

        var user = new User
        {
            Name = req.Name.Trim(),
            Email = email,
            Phone = string.IsNullOrWhiteSpace(req.Phone) ? null : req.Phone.Trim(),
            Role = req.Role,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password)
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        await _authEmails.CreateEmailVerificationAsync(user);
        await _authEmails.CreatePhoneVerificationAsync(user);

        return Ok(BuildResponse(await _sessions.CreateSessionAsync(user)));
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest req)
    {
        var email = req.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);

        if (user is null || !BCrypt.Net.BCrypt.Verify(req.Password, user.PasswordHash))
            return Unauthorized(new { message = "Invalid email or password." });

        if (user.IsBlocked)
            return StatusCode(403, new { message = "This account is blocked." });

        return Ok(BuildResponse(await _sessions.CreateSessionAsync(user)));
    }

    [HttpPost("refresh")]
    public async Task<ActionResult<AuthResponse>> Refresh(RefreshTokenRequest req)
    {
        var session = await _sessions.RefreshAsync(req.RefreshToken);
        if (session is null)
            return Unauthorized(new { message = "Your session expired. Please log in again." });

        return Ok(BuildResponse(session));
    }

    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordRequest req)
    {
        await _authEmails.RequestPasswordResetAsync(req.Email);
        return Ok(new { message = "If that email exists, a reset link was created. In demo mode, check the backend console." });
    }

    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest req)
    {
        var ok = await _authEmails.ResetPasswordAsync(req.Token, req.NewPassword);
        if (!ok)
            return BadRequest(new { message = "This reset link is invalid or expired." });

        return Ok(new { message = "Password reset successfully. Please log in again." });
    }

    [HttpPost("verify-email")]
    public async Task<IActionResult> VerifyEmail(VerifyEmailRequest req)
    {
        var ok = await _authEmails.VerifyEmailAsync(req.Token);
        if (!ok)
            return BadRequest(new { message = "This verification link is invalid or expired." });

        return Ok(new { message = "Email verified successfully." });
    }

    [HttpPost("verify-phone")]
    public async Task<IActionResult> VerifyPhone(VerifyPhoneRequest req)
    {
        var ok = await _authEmails.VerifyPhoneAsync(req.Token);
        if (!ok)
            return BadRequest(new { message = "This phone verification link is invalid or expired." });

        return Ok(new { message = "Phone number verified successfully." });
    }

    [HttpPost("resend-verification")]
    public async Task<IActionResult> ResendVerification(ResendVerificationRequest req)
    {
        await _authEmails.ResendVerificationAsync(req.Email);
        return Ok(new { message = "If that account needs verification, a new link was created. In demo mode, check the backend console." });
    }

    [AllowAnonymous]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout(LogoutRequest req)
    {
        var idText = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var sessionId = User.FindFirstValue(TokenService.SessionClaim);

        if (int.TryParse(idText, out var userId) && !string.IsNullOrWhiteSpace(sessionId))
            await _sessions.RevokeSessionAsync(userId, sessionId, req.RefreshToken);
        else if (!string.IsNullOrWhiteSpace(req.RefreshToken))
            await _sessions.RevokeByRefreshTokenAsync(req.RefreshToken);

        return NoContent();
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<UserDto>> Me()
    {
        var id = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var user = await _db.Users.FindAsync(id);
        if (user is null) return NotFound();
        return Ok(ToDto(user));
    }

    [Authorize]
    [HttpPut("me/contact")]
    public async Task<ActionResult<UpdateContactResponse>> UpdateContact(UpdateContactRequest req)
    {
        var id = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var user = await _db.Users.FindAsync(id);
        if (user is null) return NotFound();

        var email = req.Email.Trim().ToLowerInvariant();
        var phone = string.IsNullOrWhiteSpace(req.Phone) ? null : req.Phone.Trim();
        var emailChanged = !string.Equals(user.Email, email, StringComparison.OrdinalIgnoreCase);
        var phoneChanged = user.Phone != phone;

        if (emailChanged && await _db.Users.AnyAsync(u => u.Id != id && u.Email == email))
            return Conflict(new { message = "This email is already registered." });

        user.Email = email;
        user.Phone = phone;

        if (emailChanged)
        {
            user.EmailVerified = false;
            user.EmailVerifiedAt = null;
        }

        if (phoneChanged)
        {
            user.PhoneVerified = false;
            user.PhoneVerifiedAt = null;
        }

        await _db.SaveChangesAsync();

        string? emailVerificationLink = null;
        string? phoneVerificationLink = null;

        if (emailChanged || !user.EmailVerified)
            emailVerificationLink = await _authEmails.ReissueEmailVerificationAsync(user);
        if (!string.IsNullOrWhiteSpace(user.Phone) && (phoneChanged || !user.PhoneVerified))
            phoneVerificationLink = await _authEmails.ReissuePhoneVerificationAsync(user);

        return Ok(new UpdateContactResponse
        {
            User = ToDto(user),
            EmailVerificationLink = emailVerificationLink,
            PhoneVerificationLink = phoneVerificationLink
        });
    }

    private static AuthResponse BuildResponse(AuthSessionResult session) => new()
    {
        Token = session.AccessToken,
        ExpiresAt = session.AccessTokenExpiresAt,
        RefreshToken = session.RefreshToken,
        RefreshTokenExpiresAt = session.RefreshTokenExpiresAt,
        User = ToDto(session.User)
    };

    private static UserDto ToDto(User u) => new()
    {
        Id = u.Id,
        Name = u.Name,
        Email = u.Email,
        Phone = u.Phone,
        PhoneVerified = u.PhoneVerified,
        Role = u.Role,
        EmailVerified = u.EmailVerified,
        CreatedAt = u.CreatedAt
    };
}
