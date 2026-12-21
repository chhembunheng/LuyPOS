using System.Text.RegularExpressions;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Catalog.Domain;

public enum ProductKind { FOOD, DRINK, DESSERT, OTHER }
public enum StockTrackingMode { NONE, DIRECT, RECIPE }

public static class CatalogRules
{
    public const decimal MaximumMoney = 9999999999999999.99m;

    public static bool ValidMoney(decimal amount) => amount is >= 0 and <= MaximumMoney && decimal.Round(amount, 2) == amount;

    public static bool ValidImageUrl(string? url) => string.IsNullOrWhiteSpace(url) ||
        Regex.IsMatch(url.Trim(), @"\A/images/products/[a-z0-9][a-z0-9-]*\.webp\z") ||
        (Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps &&
            !string.IsNullOrEmpty(uri.Host) && string.IsNullOrEmpty(uri.UserInfo));

    public static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    public static T Parse<T>(string code, string label) where T : struct, Enum
    {
        if (!Enum.TryParse<T>(code, out var value) || !Enum.IsDefined(value) || value.ToString() != code)
            throw new RequestValidationException([$"Choose a valid {label}."]);
        return value;
    }

    public static void ValidateSelectionLimits(int min, int max, int activeOptions, bool enabled)
    {
        if (min < 0 || max < 1 || min > max || max > 50 || (enabled && max > activeOptions))
            throw new RequestValidationException(["Selection limits must be ordered and an active group must have enough active options."]);
    }
}
