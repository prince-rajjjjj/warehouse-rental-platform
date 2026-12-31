using System.Security.Claims;
using System.Text;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Scalar.AspNetCore;
using Warehouse.Api.Data;
using Warehouse.Api.Hubs;
using Warehouse.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddOpenApi();

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("Default")));

builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddScoped<AuthSessionService>();
builder.Services.AddScoped<AuthEmailService>();

builder.Services.AddScoped<BookingService>();
builder.Services.AddScoped<BookingChatService>();
builder.Services.AddScoped<BookingLifecycleService>();
builder.Services.Configure<BookingLifecycleOptions>(builder.Configuration.GetSection("BookingLifecycle"));
builder.Services.AddHostedService<BookingLifecycleWorker>();

builder.Services.AddSingleton<ImageStorageService>();
builder.Services.AddSingleton<DocumentStorageService>();

builder.Services.AddHttpClient<PaymentService>();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]!)),
            ClockSkew = TimeSpan.FromMinutes(1)
        };
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async ctx =>
            {
                var idText = ctx.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                if (!int.TryParse(idText, out var userId))
                {
                    ctx.Fail("Invalid token.");
                    return;
                }

                var db = ctx.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
                var user = await db.Users
                    .AsNoTracking()
                    .Where(u => u.Id == userId)
                    .Select(u => new { u.IsBlocked })
                    .FirstOrDefaultAsync();

                // blocked is null when the user no longer exists
                if (user is null || user.IsBlocked)
                {
                    ctx.Fail("The account is blocked or no longer exists.");
                    return;
                }

                var sessionId = ctx.Principal?.FindFirstValue(TokenService.SessionClaim);
                if (string.IsNullOrWhiteSpace(sessionId))
                {
                    ctx.Fail("The session is invalid.");
                    return;
                }

                var sessions = ctx.HttpContext.RequestServices.GetRequiredService<AuthSessionService>();
                if (!await sessions.IsSessionActiveAsync(userId, sessionId))
                    ctx.Fail("The session has expired or was revoked.");
            },
            OnMessageReceived = ctx =>
            {
                var accessToken = ctx.Request.Query["access_token"];
                var path = ctx.HttpContext.Request.Path;

                if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs/booking-chat"))
                    ctx.Token = accessToken;

                return Task.CompletedTask;
            }
        };
    });
builder.Services.AddAuthorization();
builder.Services.AddSignalR();

builder.Services.AddCors(options =>
{
    options.AddPolicy("Angular", policy =>
    {
        var allowedOrigins = new[] { "http://localhost:4200", builder.Configuration["App:FrontendUrl"] }
            .Where(origin => !string.IsNullOrWhiteSpace(origin))
            .Select(origin => origin!.TrimEnd('/'))
            .ToArray();

        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference();
}

app.UseHttpsRedirection();
app.UseStaticFiles();
app.UseCors("Angular");
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<BookingChatHub>("/hubs/booking-chat");

app.Run();
