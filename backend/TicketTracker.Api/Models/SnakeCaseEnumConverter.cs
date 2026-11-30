using System.ComponentModel;
using System.Globalization;

namespace TicketTracker.Api.Models;

// Lets query strings like ?status=in_progress bind to an enum, matching the snake_case JSON values.
public class SnakeCaseEnumConverter<TEnum>() : EnumConverter(typeof(TEnum)) where TEnum : struct, Enum
{
    public override object? ConvertFrom(ITypeDescriptorContext? context, CultureInfo? culture, object value)
    {
        if (value is string text && Enum.TryParse<TEnum>(text.Replace("_", ""), ignoreCase: true, out var result)
            && Enum.IsDefined(result))
        {
            return result;
        }

        throw new FormatException($"'{value}' is not a valid {typeof(TEnum).Name}.");
    }
}
