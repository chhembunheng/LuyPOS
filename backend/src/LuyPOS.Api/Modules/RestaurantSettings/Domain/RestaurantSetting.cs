using LuyPOS.Api.Shared.Domain;
namespace LuyPOS.Api.Modules.RestaurantSettings.Domain;

public sealed class RestaurantSetting : AuditableEntity
{
    public const long SingletonId = 1;

    public string NameEn { get; set; } = "LuyPOS";
    public string NameKh { get; set; } = "ភោជនីយដ្ឋាន";
    public string? LogoUrl { get; set; }
    public string? Address { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? OpeningHours { get; set; }
    public string Currency { get; set; } = "USD";
    public decimal UsdToKhrRate { get; set; } = 4000m;
    public decimal TaxPercent { get; set; }
    public decimal ServiceChargePercent { get; set; }
    public string? ReceiptHeader { get; set; }
    public string? ReceiptFooter { get; set; }
    public int ReceiptPaperWidth { get; set; } = 80;
    public string[] PaymentMethods { get; set; } = ["CASH_USD", "CASH_KHR"];
    public bool AutoConfirmOrders { get; set; }
    public int TableSessionTimeoutMinutes { get; set; } = 240;
    public string TimeZone { get; set; } = "Asia/Phnom_Penh";
    public string DefaultLanguage { get; set; } = "en";
    public string[] EnabledLanguages { get; set; } = ["en", "km"];
    public uint Version { get; set; }
}
