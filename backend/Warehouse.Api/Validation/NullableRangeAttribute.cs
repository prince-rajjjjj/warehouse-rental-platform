using System.ComponentModel.DataAnnotations;

namespace Warehouse.Api.Validation;

[AttributeUsage(AttributeTargets.Class, AllowMultiple = true)]
public sealed class NullableRangeAttribute : ValidationAttribute
{
    private readonly string _minProperty;
    private readonly string _maxProperty;

    public NullableRangeAttribute(string minProperty, string maxProperty)
    {
        _minProperty = minProperty;
        _maxProperty = maxProperty;
    }

    public override object TypeId => $"{GetType().FullName}:{_minProperty}:{_maxProperty}";

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is null)
            return ValidationResult.Success;

        var min = ReadComparable(value, _minProperty);
        var max = ReadComparable(value, _maxProperty);
        if (min is null || max is null || min.CompareTo(max) <= 0)
            return ValidationResult.Success;

        return new ValidationResult(
            ErrorMessage ?? $"{_minProperty} must be less than or equal to {_maxProperty}.",
            [_minProperty, _maxProperty]);
    }

    private static IComparable? ReadComparable(object value, string propertyName)
    {
        var property = value.GetType().GetProperty(propertyName);
        return property?.GetValue(value) as IComparable;
    }
}
