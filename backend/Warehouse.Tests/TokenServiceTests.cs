using System.Security.Claims;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.JsonWebTokens;
using Warehouse.Api.Models;
using Warehouse.Api.Services;

namespace Warehouse.Tests;

public class TokenServiceTests
{
    [Fact]
    public void CreateToken_includes_identity_role_issuer_audience_and_expiry()
    {
        var service = new TokenService(new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = "this-is-a-long-test-signing-key-32-chars",
                ["Jwt:Issuer"] = "WarehouseApi",
                ["Jwt:Audience"] = "WarehouseWeb",
                ["Jwt:ExpiryMinutes"] = "30"
            })
            .Build());

        var before = DateTime.UtcNow.AddMinutes(29);
        var (token, expiresAt) = service.CreateToken(new User
        {
            Id = 42,
            Name = "Prince Raj",
            Email = "prince@example.com",
            Role = UserRole.Owner
        }, "session-123");
        var after = DateTime.UtcNow.AddMinutes(31);

        var jwt = new JsonWebTokenHandler().ReadJsonWebToken(token);

        Assert.Equal("WarehouseApi", jwt.Issuer);
        Assert.Contains("WarehouseWeb", jwt.Audiences);
        Assert.InRange(expiresAt, before, after);
        Assert.Equal("42", jwt.Claims.Single(c => c.Type == ClaimTypes.NameIdentifier).Value);
        Assert.Equal("prince@example.com", jwt.Claims.Single(c => c.Type == ClaimTypes.Email).Value);
        Assert.Equal("Prince Raj", jwt.Claims.Single(c => c.Type == ClaimTypes.Name).Value);
        Assert.Equal("Owner", jwt.Claims.Single(c => c.Type == ClaimTypes.Role).Value);
        Assert.Equal("session-123", jwt.Claims.Single(c => c.Type == TokenService.SessionClaim).Value);
    }
}
