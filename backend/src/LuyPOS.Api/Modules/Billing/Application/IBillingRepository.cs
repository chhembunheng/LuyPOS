using LuyPOS.Api.Modules.Billing.Domain;
using LuyPOS.Api.Modules.Ordering.Domain;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;

namespace LuyPOS.Api.Modules.Billing.Application;

public interface IBillingRepository
{
    Task<Invoice?> InvoiceAsync(long id, bool track, CancellationToken ct);
    Task<Invoice?> ForSessionAsync(long sessionId, bool track, CancellationToken ct);
    Task<(Invoice[] Items, int Total)> ListAsync(int page, CancellationToken ct, string? search = null);
    Task<GuestOrder[]> OrdersAsync(long sessionId, bool track, CancellationToken ct);
    Task<RestaurantSetting> SettingsAsync(CancellationToken ct);
    Task<bool> ReferenceUsedAsync(TenderMethod method, string reference, CancellationToken ct);
    Task<bool> RefundReferenceUsedAsync(TenderMethod method, string reference, CancellationToken ct);
    void Add(Invoice invoice);
}

