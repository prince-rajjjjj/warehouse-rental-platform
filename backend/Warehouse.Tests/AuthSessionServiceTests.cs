using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Warehouse.Api.Data;
using Warehouse.Api.Models;
using Warehouse.Api.Services;

namespace Warehouse.Tests;

public class AuthSessionServiceTests
{
    [Fact]
    public async Task CreateSessionAsync_stores_refresh_token_and_active_session()
    {
        await using var db = CreateDb();
        var user = SeedUser(db);
        await db.SaveChangesAsync();
        var service = CreateService(db);

        var session = await service.CreateSessionAsync(user);

        Assert.NotEmpty(session.AccessToken);
        Assert.NotEmpty(session.RefreshToken);
        Assert.True(session.RefreshTokenExpiresAt > DateTime.UtcNow);
        Assert.True(await service.IsSessionActiveAsync(user.Id, db.RefreshTokens.Single().SessionId));
    }

    [Fact]
    public async Task RefreshAsync_rotates_refresh_token()
    {
        await using var db = CreateDb();
        var user = SeedUser(db);
        await db.SaveChangesAsync();
        var service = CreateService(db);
        var first = await service.CreateSessionAsync(user);

        var second = await service.RefreshAsync(first.RefreshToken);

        Assert.NotNull(second);
        Assert.NotEqual(first.RefreshToken, second.RefreshToken);
        Assert.Equal(2, db.RefreshTokens.Count());
        Assert.Single(db.RefreshTokens.Where(t => t.RevokedAt == null));
        Assert.Single(db.RefreshTokens.Where(t => t.RevokedAt != null));
    }

    [Fact]
    public async Task RevokeSessionAsync_revokes_all_tokens_in_session()
    {
        await using var db = CreateDb();
        var user = SeedUser(db);
        await db.SaveChangesAsync();
        var service = CreateService(db);
        var first = await service.CreateSessionAsync(user);
        var second = await service.RefreshAsync(first.RefreshToken);
        var sessionId = db.RefreshTokens.Select(t => t.SessionId).First();

        await service.RevokeSessionAsync(user.Id, sessionId, second!.RefreshToken);

        Assert.False(await service.IsSessionActiveAsync(user.Id, sessionId));
        Assert.All(db.RefreshTokens, t => Assert.NotNull(t.RevokedAt));
    }

    private static AppDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        return new AppDbContext(options);
    }

    private static AuthSessionService CreateService(AppDbContext db)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = "this-is-a-long-test-signing-key-32-chars",
                ["Jwt:Issuer"] = "WarehouseApi",
                ["Jwt:Audience"] = "WarehouseWeb",
                ["Jwt:ExpiryMinutes"] = "30"
            })
            .Build();

        return new AuthSessionService(db, new TokenService(config));
    }

    private static User SeedUser(AppDbContext db)
    {
        var user = new User
        {
            Name = "Renter",
            Email = $"renter-{Guid.NewGuid():N}@example.com",
            PasswordHash = "hash",
            Role = UserRole.Renter
        };
        db.Users.Add(user);
        return user;
    }
}
