using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Modules.Ordering.Domain;

namespace LuyPOS.Api.Modules.Ordering.Application;

public sealed record OrderingSettings(PricingTerms Terms, string NameEn, string NameKh, string? LogoUrl,
    string DefaultLanguage, string[] EnabledLanguages, bool AutoConfirmOrders);
public sealed record MenuRows(Product[] Items, int Total);
public sealed record ProductOptions(ProductVariant[] Variants, ModifierGroup[] Groups);

public interface IOrderRepository
{
    Task LockCatalogAsync(CancellationToken ct);
    Task<OrderingSettings> SettingsAsync(CancellationToken ct);
    Task<PricingTerms?> SessionTermsAsync(long sessionId, CancellationToken ct);
    Task<MenuCategory[]> CategoriesAsync(CancellationToken ct);
    Task<MenuRows> PageMenuAsync(MenuQuery query, int pageSize, CancellationToken ct);
    Task<Product[]> ProductsAsync(long[] ids, CancellationToken ct);
    Task<ProductOptions> OptionsAsync(Product[] products, CancellationToken ct);
    Task<Dictionary<long, long>> ReservedAsync(long[] ids, CancellationToken ct, long? excludingOrder = null);
    Task<GuestOrder?> ByKeyAsync(long guestId, Guid key, CancellationToken ct);
    Task<GuestOrder?> StaffKeyAsync(long employeeId, Guid key, CancellationToken ct);
    Task<int> RecentOrdersAsync(long guestId, DateTime cutoff, CancellationToken ct);
    Task<GuestOrder?> FindAsync(long id, CancellationToken ct);
    Task<(GuestOrder[] Items, int Total)> ListAsync(OrderListQuery query, int size, long? guestId,
        long? sessionId, CancellationToken ct);
    Task<(int Count, string? Currency, OrderAmounts Amounts)> BillAsync(long sessionId, CancellationToken ct);
    void Add(GuestOrder order);
    void AuditRejection(long employeeId, long orderId);
    Task SaveAsync(CancellationToken ct);
}
