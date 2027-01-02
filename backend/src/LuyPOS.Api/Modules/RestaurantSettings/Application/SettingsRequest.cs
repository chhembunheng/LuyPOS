using System.ComponentModel.DataAnnotations;

namespace LuyPOS.Api.Modules.RestaurantSettings.Application;

public sealed record SettingsRequest(
    [Required, StringLength(160)] string NameEn,
    [Required, StringLength(160)] string NameKh,
    [StringLength(1000)] string? LogoUrl,
    [StringLength(500)] string? Address,
    [StringLength(40)] string? Phone,
    [EmailAddress, StringLength(254)] string? Email,
    [StringLength(1000)] string? OpeningHours,
    [Required] string Currency,
    decimal UsdToKhrRate,
    decimal TaxPercent,
    decimal ServiceChargePercent,
    [StringLength(1000)] string? ReceiptHeader,
    [StringLength(1000)] string? ReceiptFooter,
    [Required, MinLength(1), MaxLength(5)] string[] PaymentMethods,
    bool AutoConfirmOrders,
    [Range(15, 1440)] int TableSessionTimeoutMinutes,
    [Required, StringLength(100)] string TimeZone,
    [Required] string DefaultLanguage,
    [Required, MinLength(1), MaxLength(3)] string[] EnabledLanguages,
    uint Version,
    int? ReceiptPaperWidth = null);
