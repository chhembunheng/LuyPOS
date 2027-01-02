using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.RestaurantSettings.Domain;

public static class RestaurantPreferences
{
    public static void Validate(string currency, decimal rate, decimal tax, decimal service,
        string? logo, string timeZone, string[] methods, string[] languages, string defaultLanguage)
    {
        var errors = new List<string>();
        if (currency is not ("USD" or "KHR") || rate is < 0.0001m or > 1000000m || decimal.Round(rate, 4) != rate)
            errors.Add("Use USD or KHR and a positive exchange rate with at most four decimal places.");
        if (tax is < 0 or > 100 || service is < 0 or > 100 || decimal.Round(tax, 2) != tax || decimal.Round(service, 2) != service)
            errors.Add("Tax and service charge must be between 0 and 100 with at most two decimal places.");
        if (!ValidList(methods, ["CASH_USD", "CASH_KHR", "KHQR", "BANK_TRANSFER", "OTHER"]))
            errors.Add("Select at least one supported payment method without duplicates.");
        if (!ValidList(languages, ["en", "km", "zh"]) || !languages.Contains(defaultLanguage))
            errors.Add("Choose English, Khmer or Chinese and enable the default language.");
        if (!TimeZoneInfo.TryConvertIanaIdToWindowsId(timeZone, out _) || !TimeZoneInfo.TryFindSystemTimeZoneById(timeZone, out _))
            errors.Add("Use an IANA time zone, such as Asia/Phnom_Penh.");
        if (logo is not null && !Application.RestaurantLogoStorage.IsLogoUrl(logo) &&
            (!Uri.TryCreate(logo, UriKind.Absolute, out var url) || url.Scheme != Uri.UriSchemeHttps ||
             string.IsNullOrEmpty(url.Host) || !string.IsNullOrEmpty(url.UserInfo)))
            errors.Add("Use an HTTPS logo URL without embedded credentials.");
        if (errors.Count > 0)
            throw new RequestValidationException(errors);
    }

    private static bool ValidList(string[] values, string[] allowed) =>
        values.Length > 0 && values.All(allowed.Contains) && values.Distinct().Count() == values.Length;
}
