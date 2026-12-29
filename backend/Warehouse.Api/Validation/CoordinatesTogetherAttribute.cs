using System.ComponentModel.DataAnnotations;

namespace Warehouse.Api.Validation;

[AttributeUsage(AttributeTargets.Class)]
public sealed class CoordinatesTogetherAttribute : ValidationAttribute
{
    private readonly string _latitudeProperty;
    private readonly string _longitudeProperty;

    public CoordinatesTogetherAttribute(string latitudeProperty = "Latitude", string longitudeProperty = "Longitude")
    {
        _latitudeProperty = latitudeProperty;
        _longitudeProperty = longitudeProperty;
    }

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is null)
            return ValidationResult.Success;

        var latitude = ReadValue(value, _latitudeProperty);
        var longitude = ReadValue(value, _longitudeProperty);
        if (latitude.HasValue == longitude.HasValue)
            return ValidationResult.Success;

        return new ValidationResult(
            ErrorMessage ?? $"{_latitudeProperty} and {_longitudeProperty} must be provided together.",
            [_latitudeProperty, _longitudeProperty]);
    }

    private static double? ReadValue(object value, string propertyName)
    {
        var property = value.GetType().GetProperty(propertyName);
        return property?.GetValue(value) as double?;
    }
}
