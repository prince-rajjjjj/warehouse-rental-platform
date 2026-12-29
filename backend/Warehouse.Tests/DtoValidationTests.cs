using System.ComponentModel.DataAnnotations;
using Warehouse.Api.Dtos;

namespace Warehouse.Tests;

public class DtoValidationTests
{
    [Fact]
    public void WarehouseSearchQuery_rejects_min_price_above_max_price()
    {
        var query = new WarehouseSearchQuery { MinPrice = 5000, MaxPrice = 4000 };

        var errors = Validate(query);

        Assert.Contains(errors, e => e.ErrorMessage == "Minimum price must be less than or equal to maximum price.");
    }

    [Fact]
    public void WarehouseSearchQuery_rejects_min_size_above_max_size()
    {
        var query = new WarehouseSearchQuery { MinSize = 5000, MaxSize = 4000 };

        var errors = Validate(query);

        Assert.Contains(errors, e => e.ErrorMessage == "Minimum size must be less than or equal to maximum size.");
    }

    [Fact]
    public void WarehouseSearchQuery_rejects_partial_coordinates()
    {
        var query = new WarehouseSearchQuery { Latitude = 28.6 };

        var errors = Validate(query);

        Assert.Contains(errors, e => e.ErrorMessage == "Latitude and longitude must be provided together.");
    }

    [Fact]
    public void CreateBookingRequest_rejects_empty_or_reversed_date_range()
    {
        var request = new CreateBookingRequest
        {
            WarehouseId = 1,
            StartDate = new DateOnly(2026, 12, 29),
            EndDate = new DateOnly(2026, 12, 29)
        };

        var errors = Validate(request);

        Assert.Contains(errors, e => e.ErrorMessage == "End date must be after start date.");
    }

    [Fact]
    public void BlockedDateRequest_allows_same_day_range()
    {
        var request = new BlockedDateRequest
        {
            StartDate = new DateOnly(2026, 12, 29),
            EndDate = new DateOnly(2026, 12, 29)
        };

        var errors = Validate(request);

        Assert.Empty(errors);
    }

    [Theory]
    [InlineData("987654321")]
    [InlineData("98765432101")]
    [InlineData("98765abc90")]
    [InlineData("5123456789")]
    public void UpdateContactRequest_rejects_phone_that_is_not_valid_indian_mobile(string phone)
    {
        var request = new UpdateContactRequest
        {
            Email = "renter@example.com",
            Phone = phone
        };

        var errors = Validate(request);

        Assert.Contains(errors, e => e.ErrorMessage == "Phone must be a valid 10-digit Indian mobile number.");
    }

    [Fact]
    public void UpdateContactRequest_allows_empty_phone()
    {
        var request = new UpdateContactRequest
        {
            Email = "renter@example.com",
            Phone = null
        };

        var errors = Validate(request);

        Assert.Empty(errors);
    }

    [Theory]
    [InlineData("6123456789")]
    [InlineData("7123456789")]
    [InlineData("8123456789")]
    [InlineData("9123456789")]
    public void UpdateContactRequest_allows_valid_indian_mobile(string phone)
    {
        var request = new UpdateContactRequest
        {
            Email = "renter@example.com",
            Phone = phone
        };

        var errors = Validate(request);

        Assert.Empty(errors);
    }

    private static List<ValidationResult> Validate(object value)
    {
        var errors = new List<ValidationResult>();
        Validator.TryValidateObject(value, new ValidationContext(value), errors, validateAllProperties: true);
        return errors;
    }
}
