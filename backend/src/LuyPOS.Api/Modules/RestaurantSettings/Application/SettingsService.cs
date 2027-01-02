using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.RestaurantSettings.Application;

public interface ISettingsService
{
    Task<SettingsRequest> GetAsync(CancellationToken ct);
    Task<SettingsRequest> UpdateAsync(SettingsRequest request, long actorId, CancellationToken ct);
}

public sealed class SettingsService(ISettingsRepository repository, RestaurantLogoStorage logos) : ISettingsService
{
    public async Task<SettingsRequest> GetAsync(CancellationToken ct) => ToDto(await repository.GetAsync(ct));

    public async Task<SettingsRequest> UpdateAsync(SettingsRequest request, long actorId, CancellationToken ct)
    {
        RestaurantPreferences.Validate(request.Currency, request.UsdToKhrRate, request.TaxPercent,
            request.ServiceChargePercent, Optional(request.LogoUrl), request.TimeZone,
            request.PaymentMethods, request.EnabledLanguages, request.DefaultLanguage);

        var setting = await repository.GetAsync(ct);
        if (setting.Version != request.Version)
            throw new ConflictException("Restaurant settings changed. Reload before saving.");

        if (request.ReceiptPaperWidth is not (null or 58 or 80))
            throw new RequestValidationException(["Choose 58 mm or 80 mm receipt paper."]);
        setting.ReceiptPaperWidth = request.ReceiptPaperWidth ?? setting.ReceiptPaperWidth;
        if (RestaurantLogoStorage.IsLogoUrl(request.LogoUrl) &&
            await logos.ReadAsync(request.LogoUrl![RestaurantLogoStorage.PublicPrefix.Length..], ct) is null)
            throw new RequestValidationException(["The restaurant logo could not be found."]);
        setting.NameEn = request.NameEn.Trim();
        setting.NameKh = request.NameKh.Trim();
        setting.LogoUrl = Optional(request.LogoUrl);
        setting.Address = Optional(request.Address);
        setting.Phone = Optional(request.Phone);
        setting.Email = Optional(request.Email);
        setting.OpeningHours = Optional(request.OpeningHours);
        setting.Currency = request.Currency;
        setting.UsdToKhrRate = request.UsdToKhrRate;
        setting.TaxPercent = request.TaxPercent;
        setting.ServiceChargePercent = request.ServiceChargePercent;
        setting.ReceiptHeader = Optional(request.ReceiptHeader);
        setting.ReceiptFooter = Optional(request.ReceiptFooter);
        setting.PaymentMethods = request.PaymentMethods;
        setting.AutoConfirmOrders = request.AutoConfirmOrders;
        setting.TableSessionTimeoutMinutes = request.TableSessionTimeoutMinutes;
        setting.TimeZone = request.TimeZone;
        setting.DefaultLanguage = request.DefaultLanguage;
        setting.EnabledLanguages = request.EnabledLanguages;
        await repository.SaveAsync(setting, request.Version, actorId, ct);
        return ToDto(setting);
    }

    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static SettingsRequest ToDto(RestaurantSetting x) => new(
        x.NameEn, x.NameKh, x.LogoUrl, x.Address, x.Phone, x.Email, x.OpeningHours, x.Currency,
        x.UsdToKhrRate, x.TaxPercent, x.ServiceChargePercent, x.ReceiptHeader, x.ReceiptFooter,
        x.PaymentMethods, x.AutoConfirmOrders, x.TableSessionTimeoutMinutes, x.TimeZone, x.DefaultLanguage,
        x.EnabledLanguages, x.Version, x.ReceiptPaperWidth);
}
