using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Warehouse.Api.Data;
using Warehouse.Api.Models;

namespace Warehouse.Api.Services;

public class AuthSessionResult
{
    public User User { get; init; } = null!;
    public string AccessToken { get; init; } = string.Empty;
    public DateTime AccessTokenExpiresAt { get; init; }
    public string RefreshToken { get; init; } = string.Empty;
    public DateTime RefreshTokenExpiresAt { get; init; }
}

public class AuthSessionService
{
    private const int RefreshTokenBytes = 64;
    private static readonly TimeSpan RefreshTokenLifetime = TimeSpan.FromDays(14);

    private readonly AppDbContext _db;
    private readonly ITokenService _tokens;

    public AuthSessionService(AppDbContext db, ITokenService tokens)
    {
        _db = db;
        _tokens = tokens;
    }

    public async Task<AuthSessionResult> CreateSessionAsync(User user)
    {
        var sessionId = Guid.NewGuid().ToString("N");
        return await AddRefreshTokenAsync(user, sessionId);
    }

    public async Task<AuthSessionResult?> RefreshAsync(string refreshToken)
    {
        var tokenHash = Hash(refreshToken);
        var stored = await _db.RefreshTokens
            .Include(t => t.User)
            .FirstOrDefaultAsync(t => t.TokenHash == tokenHash);

        if (stored is null || !stored.IsActive || stored.User.IsBlocked)
            return null;

        var result = await AddRefreshTokenAsync(stored.User, stored.SessionId);
        stored.RevokedAt = DateTime.UtcNow;
        stored.ReplacedByTokenHash = Hash(result.RefreshToken);
        await _db.SaveChangesAsync();

        return result;
    }

    public async Task RevokeSessionAsync(int userId, string? sessionId, string? refreshToken = null)
    {
        var refreshTokenHash = string.IsNullOrWhiteSpace(refreshToken) ? null : Hash(refreshToken);
        var query = _db.RefreshTokens.Where(t => t.UserId == userId && t.RevokedAt == null);

        if (!string.IsNullOrWhiteSpace(sessionId))
            query = query.Where(t => t.SessionId == sessionId);
        else if (refreshTokenHash is not null)
            query = query.Where(t => t.TokenHash == refreshTokenHash);
        else
            return;

        var now = DateTime.UtcNow;
        var tokens = await query.ToListAsync();
        foreach (var token in tokens)
            token.RevokedAt = now;

        await _db.SaveChangesAsync();
    }

    public async Task RevokeByRefreshTokenAsync(string refreshToken)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
            return;

        var tokenHash = Hash(refreshToken);
        var stored = await _db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == tokenHash);
        if (stored is null)
            return;

        await RevokeSessionAsync(stored.UserId, stored.SessionId);
    }

    public async Task RevokeAllUserSessionsAsync(int userId)
    {
        var now = DateTime.UtcNow;
        var tokens = await _db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null)
            .ToListAsync();

        foreach (var token in tokens)
            token.RevokedAt = now;

        await _db.SaveChangesAsync();
    }

    public async Task<bool> IsSessionActiveAsync(int userId, string sessionId)
    {
        return await _db.RefreshTokens.AnyAsync(t =>
            t.UserId == userId
            && t.SessionId == sessionId
            && t.RevokedAt == null
            && t.ExpiresAt > DateTime.UtcNow);
    }

    private async Task<AuthSessionResult> AddRefreshTokenAsync(User user, string sessionId)
    {
        var refreshToken = CreateRefreshToken();
        var refreshExpires = DateTime.UtcNow.Add(RefreshTokenLifetime);
        var (accessToken, accessExpires) = _tokens.CreateToken(user, sessionId);

        _db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = Hash(refreshToken),
            SessionId = sessionId,
            ExpiresAt = refreshExpires
        });
        await _db.SaveChangesAsync();

        return new AuthSessionResult
        {
            User = user,
            AccessToken = accessToken,
            AccessTokenExpiresAt = accessExpires,
            RefreshToken = refreshToken,
            RefreshTokenExpiresAt = refreshExpires
        };
    }

    private static string CreateRefreshToken()
    {
        var bytes = RandomNumberGenerator.GetBytes(RefreshTokenBytes);
        return Convert.ToBase64String(bytes);
    }

    private static string Hash(string token)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(token));
        return Convert.ToHexString(bytes);
    }
}
