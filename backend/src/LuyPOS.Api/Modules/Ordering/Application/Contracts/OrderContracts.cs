using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using LuyPOS.Api.Modules.Ordering.Domain;

namespace LuyPOS.Api.Modules.Ordering.Application.Contracts;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record CartLineRequest([Range(1, long.MaxValue)] long ProductId, [Range(1, long.MaxValue)] long? VariantId,
    [Range(1, 50)] int Quantity, [Required, MaxLength(2500)] long[] ModifierIds, [StringLength(300)] string? Instructions);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record QuoteRequest([Required, MinLength(1), MaxLength(30)] CartLineRequest[] Items);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record SubmitOrderRequest(Guid IdempotencyKey, [Required, RegularExpression("^[0-9A-F]{64}$")] string QuoteVersion,
    [Required, MinLength(1), MaxLength(30)] CartLineRequest[] Items);

public sealed record ModifierSnapshot(string Name, string? NameKh, decimal AdditionalPrice);
public sealed record LineSnapshot(string Name, string? NameKh, string? VariantName, string? VariantNameKh,
    decimal UnitPrice, decimal ChargedUnitPrice, int Quantity, decimal LineTotal, string? Instructions, ModifierSnapshot[] Modifiers,
    long Id = 0, string? Status = null, string? CancellationReason = null);
public sealed record CartQuote(string Version, string Currency, OrderAmounts Amounts, LineSnapshot[] Items);
public sealed record OrderSummary(long Id, string Number, string Status, string TableNumber, string Currency,
    OrderAmounts Amounts, DateTime? CreatedAt, string? RejectionReason, LineSnapshot[] Items, string Source = "QR_CODE");
public sealed record ReorderDraft(CartLineRequest[] Items, CartQuote Quote);
public sealed record OrderSubmission(OrderSummary Order, bool Replayed);
public sealed record PublicOrderRequest([Required, RegularExpression("^[0-9A-F]{64}$")] string Credential,
    [Required] SubmitOrderRequest Order);
public sealed record PublicOrderSubmission(OrderSummary Order, bool Replayed, string Credential,
    LuyPOS.Api.Modules.Dining.Application.Contracts.GuestSessionResponse Session);
public sealed record SharedBill(string TableNumber, string Status, string Currency, int OrderCount, OrderAmounts Amounts,
    decimal Discount = 0, decimal? Paid = null, decimal? Balance = null);
public sealed record RejectOrderRequest([Required, StringLength(300)] string Reason);

public class MenuQuery
{
    [MaxLength(50)] public long[]? FavoriteIds { get; set; }
    [StringLength(100)] public string? Search { get; set; }
    [Range(1, long.MaxValue)] public long? CategoryId { get; set; }
    [Range(1, 1000000)] public int Page { get; set; } = 1;
}

public class OrderListQuery
{
    [Range(1, 1000000)] public int Page { get; set; } = 1;
    [Range(1, long.MaxValue)] public long? SessionId { get; set; }
    [RegularExpression("^(PENDING|CONFIRMED|PREPARING|READY|SERVED|COMPLETED|REJECTED|CANCELLED)$")] public string? Status { get; set; }
    [StringLength(32)] public string? Table { get; set; }
    [StringLength(100)] public string? Search { get; set; }
}

public sealed record OrderPage(OrderSummary[] Items, int Page, int PageSize, int Total);
public sealed record MenuCategory(long Id, string Name, string? NameKh);
public sealed record MenuItem(long Id, string Name, string? NameKh, string? Description, string? DescriptionKh, string? ImageUrl,
    decimal UnitPrice, bool IsFeatured, bool SoldOut, bool HasVariants);
public sealed record MenuVariant(long Id, string Name, string? NameKh, decimal UnitPrice);
public sealed record MenuModifier(long Id, string Name, string? NameKh, decimal AdditionalPrice);
public sealed record MenuGroup(long Id, string Name, string? NameKh, int MinSelections, int MaxSelections, MenuModifier[] Options);
public sealed record MenuProduct(MenuItem Product, MenuVariant[] Variants, MenuGroup[] Groups);
public sealed record GuestOrderingContext(Guid CartKey, string RestaurantNameEn, string RestaurantNameKh, string? LogoUrl,
    string DefaultLanguage, string[] EnabledLanguages, string Currency, string TableNumber, string SessionStatus);
public sealed record RestaurantMenu(Guid CartKey, string RestaurantNameEn, string RestaurantNameKh, string? LogoUrl,
    string DefaultLanguage, string[] EnabledLanguages, string Currency, string TableNumber, string SessionStatus,
    MenuCategory[] Categories, MenuItem[] Products, int Page, int PageSize, int Total);
public sealed record PublicRestaurantMenu(string RestaurantNameEn, string RestaurantNameKh, string? LogoUrl,
    string DefaultLanguage, string[] EnabledLanguages, string Currency, string TableNumber,
    MenuCategory[] Categories, MenuItem[] Products, int Page, int PageSize, int Total);
