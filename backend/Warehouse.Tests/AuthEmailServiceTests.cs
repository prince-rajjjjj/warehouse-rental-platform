using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Warehouse.Api.Data;
using Warehouse.Api.Models;
using Warehouse.Api.Services;

namespace Warehouse.Tests;

public class AuthEmailServiceTests
{
    [Fact]
    public async Task VerifyEmailAsync_marks_user_verified_from_demo_link()
    {
        await using var db = CreateDb();
        var user = SeedUser(db);
        await db.SaveChangesAsync();
        var logger = new CapturingLogger<AuthEmailService>();
        var service = CreateService(db, logger);

        await service.CreateEmailVerificationAsync(user);
        var token = ExtractToken(logger.LastMessage);

        var ok = await service.VerifyEmailAsync(token);

        Assert.True(ok);
        Assert.True(user.EmailVerified);
        Assert.NotNull(user.EmailVerifiedAt);
    }

    [Fact]
    public async Task VerifyPhoneAsync_marks_user_phone_verified_from_demo_link()
    {
        await using var db = CreateDb();
        var user = SeedUser(db);
        user.Phone = "9876543210";
        await db.SaveChangesAsync();
        var logger = new CapturingLogger<AuthEmailService>();
        var service = CreateService(db, logger);

        await service.CreatePhoneVerificationAsync(user);
        var token = ExtractToken(logger.LastMessage);

        var ok = await service.VerifyPhoneAsync(token);

        Assert.True(ok);
        Assert.True(user.PhoneVerified);
        Assert.NotNull(user.PhoneVerifiedAt);
    }

    [Fact]
    public async Task ResetPasswordAsync_changes_password_and_revokes_sessions()
    {
        await using var db = CreateDb();
        var user = SeedUser(db);
        await db.SaveChangesAsync();
        var sessions = CreateSessionService(db);
        var session = await sessions.CreateSessionAsync(user);
        var sessionId = db.RefreshTokens.Single().SessionId;
        var logger = new CapturingLogger<AuthEmailService>();
        var service = CreateService(db, logger);

        await service.RequestPasswordResetAsync(user.Email);
        var token = ExtractToken(logger.LastMessage);

        var ok = await service.ResetPasswordAsync(token, "new-password-123");

        Assert.True(ok);
        Assert.True(BCrypt.Net.BCrypt.Verify("new-password-123", user.PasswordHash));
        Assert.True(user.EmailVerified);
        Assert.False(await sessions.IsSessionActiveAsync(user.Id, sessionId));
        Assert.False(await sessions.RefreshAsync(session.RefreshToken) is not null);
    }

    private static AppDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        return new AppDbContext(options);
    }

    private static AuthEmailService CreateService(
        AppDbContext db,
        ILogger<AuthEmailService> logger)
    {
        return new AuthEmailService(db, CreateSessionService(db), CreateConfig(), logger);
    }

    private static AuthSessionService CreateSessionService(AppDbContext db)
    {
        return new AuthSessionService(db, new TokenService(CreateConfig()));
    }

    private static IConfiguration CreateConfig()
    {
        return new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = "this-is-a-long-test-signing-key-32-chars",
                ["Jwt:Issuer"] = "WarehouseApi",
                ["Jwt:Audience"] = "WarehouseWeb",
                ["Jwt:ExpiryMinutes"] = "30",
                ["App:FrontendUrl"] = "http://localhost:4200"
            })
            .Build();
    }

    private static User SeedUser(AppDbContext db)
    {
        var user = new User
        {
            Name = "Renter",
            Email = $"renter-{Guid.NewGuid():N}@example.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("old-password-123"),
            Role = UserRole.Renter
        };
        db.Users.Add(user);
        return user;
    }

    private static string ExtractToken(string? message)
    {
        Assert.False(string.IsNullOrWhiteSpace(message));
        var marker = "token=";
        var start = message!.IndexOf(marker, StringComparison.Ordinal);
        Assert.True(start >= 0);
        return Uri.UnescapeDataString(message[(start + marker.Length)..]);
    }

    private sealed class CapturingLogger<T> : ILogger<T>
    {
        public string? LastMessage { get; private set; }

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter)
        {
            LastMessage = formatter(state, exception);
        }
    }
}
