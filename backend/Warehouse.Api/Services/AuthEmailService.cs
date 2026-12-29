using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Data;
using Warehouse.Api.Models;

namespace Warehouse.Api.Services;

public class AuthEmailService
{
    private const int TokenBytes = 32;
    private static readonly TimeSpan VerificationLifetime = TimeSpan.FromDays(2);
    private static readonly TimeSpan PasswordResetLifetime = TimeSpan.FromHours(1);

    private readonly AppDbContext _db;
    private readonly AuthSessionService _sessions;
    private readonly IConfiguration _config;
    private readonly ILogger<AuthEmailService> _logger;

    public AuthEmailService(
        AppDbContext db,
        AuthSessionService sessions,
        IConfiguration config,
        ILogger<AuthEmailService> logger)
    {
        _db = db;
        _sessions = sessions;
        _config = config;
        _logger = logger;
    }

    public async Task<string?> CreateEmailVerificationAsync(User user)
    {
        if (user.EmailVerified)
            return null;

        var token = await StoreTokenAsync(user.Id, AuthEmailTokenPurpose.EmailVerification, VerificationLifetime);
        var link = BuildFrontendLink("verify-email", token);
        LogDemoLink("email verification", user.Email, link);
        return link;
    }

    public async Task<string?> CreatePhoneVerificationAsync(User user)
    {
        if (string.IsNullOrWhiteSpace(user.Phone) || user.PhoneVerified)
            return null;

        var token = await StoreTokenAsync(user.Id, AuthEmailTokenPurpose.PhoneVerification, VerificationLifetime);
        var link = BuildFrontendLink("verify-phone", token);
        LogDemoLink("phone verification", user.Phone, link);
        return link;
    }

    public async Task<string?> ReissueEmailVerificationAsync(User user)
    {
        var activeTokens = await _db.AuthEmailTokens
            .Where(t =>
                t.UserId == user.Id &&
                t.Purpose == AuthEmailTokenPurpose.EmailVerification &&
                t.UsedAt == null &&
                t.ExpiresAt > DateTime.UtcNow)
            .ToListAsync();

        foreach (var token in activeTokens)
            token.UsedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return await CreateEmailVerificationAsync(user);
    }

    public async Task<string?> ReissuePhoneVerificationAsync(User user)
    {
        var activeTokens = await _db.AuthEmailTokens
            .Where(t =>
                t.UserId == user.Id &&
                t.Purpose == AuthEmailTokenPurpose.PhoneVerification &&
                t.UsedAt == null &&
                t.ExpiresAt > DateTime.UtcNow)
            .ToListAsync();

        foreach (var token in activeTokens)
            token.UsedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return await CreatePhoneVerificationAsync(user);
    }

    public async Task ResendVerificationAsync(string email)
    {
        var user = await FindUserByEmailAsync(email);
        if (user is not null && !user.IsBlocked && !user.EmailVerified)
            await CreateEmailVerificationAsync(user);
    }

    public async Task<bool> VerifyEmailAsync(string token)
    {
        var stored = await FindActiveTokenAsync(token, AuthEmailTokenPurpose.EmailVerification);
        if (stored is null)
            return false;

        var now = DateTime.UtcNow;
        stored.UsedAt = now;
        stored.User.EmailVerified = true;
        stored.User.EmailVerifiedAt = now;
        await _db.SaveChangesAsync();
        return true;
    }

    public async Task<bool> VerifyPhoneAsync(string token)
    {
        var stored = await FindActiveTokenAsync(token, AuthEmailTokenPurpose.PhoneVerification);
        if (stored is null || string.IsNullOrWhiteSpace(stored.User.Phone))
            return false;

        var now = DateTime.UtcNow;
        stored.UsedAt = now;
        stored.User.PhoneVerified = true;
        stored.User.PhoneVerifiedAt = now;
        await _db.SaveChangesAsync();
        return true;
    }

    public async Task RequestPasswordResetAsync(string email)
    {
        var user = await FindUserByEmailAsync(email);
        if (user is null || user.IsBlocked)
            return;

        var token = await StoreTokenAsync(user.Id, AuthEmailTokenPurpose.PasswordReset, PasswordResetLifetime);
        LogDemoLink("password reset", user.Email, BuildFrontendLink("reset-password", token));
    }

    public async Task<bool> ResetPasswordAsync(string token, string newPassword)
    {
        var stored = await FindActiveTokenAsync(token, AuthEmailTokenPurpose.PasswordReset);
        if (stored is null || stored.User.IsBlocked)
            return false;

        var now = DateTime.UtcNow;
        stored.UsedAt = now;
        stored.User.PasswordHash = BCrypt.Net.BCrypt.HashPassword(newPassword);
        stored.User.EmailVerified = true;
        stored.User.EmailVerifiedAt ??= now;
        await _sessions.RevokeAllUserSessionsAsync(stored.UserId);
        await _db.SaveChangesAsync();
        return true;
    }

    private async Task<User?> FindUserByEmailAsync(string email)
    {
        var normalized = email.Trim().ToLowerInvariant();
        return await _db.Users.FirstOrDefaultAsync(u => u.Email == normalized);
    }

    private async Task<AuthEmailToken?> FindActiveTokenAsync(string token, AuthEmailTokenPurpose purpose)
    {
        if (string.IsNullOrWhiteSpace(token))
            return null;

        var tokenHash = Hash(token);
        var stored = await _db.AuthEmailTokens
            .Include(t => t.User)
            .FirstOrDefaultAsync(t => t.TokenHash == tokenHash && t.Purpose == purpose);

        return stored is { IsActive: true } ? stored : null;
    }

    private async Task<string> StoreTokenAsync(int userId, AuthEmailTokenPurpose purpose, TimeSpan lifetime)
    {
        var token = CreateToken();
        _db.AuthEmailTokens.Add(new AuthEmailToken
        {
            UserId = userId,
            Purpose = purpose,
            TokenHash = Hash(token),
            ExpiresAt = DateTime.UtcNow.Add(lifetime)
        });
        await _db.SaveChangesAsync();
        return token;
    }

    private string BuildFrontendLink(string path, string token)
    {
        var baseUrl = _config["App:FrontendUrl"]?.TrimEnd('/') ?? "http://localhost:4200";
        return $"{baseUrl}/{path}?token={Uri.EscapeDataString(token)}";
    }

    private void LogDemoLink(string purpose, string email, string link)
    {
        _logger.LogWarning("DEMO VERIFICATION: {Purpose} link for {Email}: {Link}", purpose, email, link);
    }

    private static string CreateToken()
    {
        var bytes = RandomNumberGenerator.GetBytes(TokenBytes);
        return Convert.ToBase64String(bytes);
    }

    private static string Hash(string token)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(token));
        return Convert.ToHexString(bytes);
    }
}
