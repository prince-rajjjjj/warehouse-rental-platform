using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Warehouse.Api.Data;
using Warehouse.Api.Models;

namespace Warehouse.Api.Services;

public class BookingLifecycleOptions
{
    public bool Enabled { get; set; } = true;
    public int IntervalMinutes { get; set; } = 5;
}

public record BookingLifecycleResult(int ExpiredHoldsCancelled, int BookingsCompleted);

public class BookingLifecycleService
{
    private readonly AppDbContext _db;

    public BookingLifecycleService(AppDbContext db) => _db = db;

    public async Task<BookingLifecycleResult> ApplyAsync(DateTime utcNow, CancellationToken cancellationToken = default)
    {
        var today = DateOnly.FromDateTime(utcNow);

        var expired = await _db.Bookings
            .Include(b => b.Payments)
            .Where(b => b.Status == BookingStatus.PendingPayment
                && b.HoldExpiresAt != null
                && b.HoldExpiresAt <= utcNow)
            .ToListAsync(cancellationToken);

        foreach (var booking in expired)
        {
            booking.Status = BookingStatus.Cancelled;
            booking.HoldExpiresAt = null;

            foreach (var payment in booking.Payments.Where(p => p.Status == PaymentStatus.Created))
                payment.Status = PaymentStatus.Failed;
        }

        var completed = await _db.Bookings
            .Where(b => b.Status == BookingStatus.Confirmed && b.EndDate <= today)
            .ToListAsync(cancellationToken);

        foreach (var booking in completed)
        {
            booking.Status = BookingStatus.Completed;
            booking.HoldExpiresAt = null;
        }

        if (expired.Count > 0 || completed.Count > 0)
            await _db.SaveChangesAsync(cancellationToken);

        return new BookingLifecycleResult(expired.Count, completed.Count);
    }
}

public class BookingLifecycleWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<BookingLifecycleWorker> _logger;
    private readonly BookingLifecycleOptions _options;

    public BookingLifecycleWorker(
        IServiceScopeFactory scopeFactory,
        ILogger<BookingLifecycleWorker> logger,
        IOptions<BookingLifecycleOptions> options)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
        _options = options.Value;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_options.Enabled)
            return;

        var interval = TimeSpan.FromMinutes(Math.Max(1, _options.IntervalMinutes));

        while (!stoppingToken.IsCancellationRequested)
        {
            await RunOnceAsync(stoppingToken);
            await Task.Delay(interval, stoppingToken);
        }
    }

    private async Task RunOnceAsync(CancellationToken cancellationToken)
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var lifecycle = scope.ServiceProvider.GetRequiredService<BookingLifecycleService>();
            var result = await lifecycle.ApplyAsync(DateTime.UtcNow, cancellationToken);

            if (result.ExpiredHoldsCancelled > 0 || result.BookingsCompleted > 0)
            {
                _logger.LogInformation(
                    "Booking lifecycle updated {ExpiredCount} expired holds and {CompletedCount} completed bookings.",
                    result.ExpiredHoldsCancelled,
                    result.BookingsCompleted);
            }
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Booking lifecycle job failed.");
        }
    }
}
