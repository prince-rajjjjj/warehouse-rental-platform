using System.ComponentModel.DataAnnotations;

namespace Warehouse.Api.Validation;

[AttributeUsage(AttributeTargets.Class)]
public sealed class DateRangeAttribute : ValidationAttribute
{
    private readonly string _startProperty;
    private readonly string _endProperty;
    private readonly bool _endExclusive;

    public DateRangeAttribute(string startProperty, string endProperty, bool endExclusive = true)
    {
        _startProperty = startProperty;
        _endProperty = endProperty;
        _endExclusive = endExclusive;
    }

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is null)
            return ValidationResult.Success;

        var start = ReadDate(value, _startProperty);
        var end = ReadDate(value, _endProperty);
        if (start is null || end is null)
            return ValidationResult.Success;

        var valid = _endExclusive ? start.Value < end.Value : start.Value <= end.Value;
        if (valid)
            return ValidationResult.Success;

        var message = ErrorMessage
            ?? (_endExclusive
                ? $"{_endProperty} must be after {_startProperty}."
                : $"{_endProperty} must be on or after {_startProperty}.");

        return new ValidationResult(message, [_startProperty, _endProperty]);
    }

    private static DateOnly? ReadDate(object value, string propertyName)
    {
        var property = value.GetType().GetProperty(propertyName);
        return property?.GetValue(value) as DateOnly?;
    }
}
