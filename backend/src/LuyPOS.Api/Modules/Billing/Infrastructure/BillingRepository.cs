using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Billing.Application;
using LuyPOS.Api.Modules.Billing.Domain;
using LuyPOS.Api.Modules.Ordering.Application;
using LuyPOS.Api.Modules.Ordering.Domain;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Billing.Infrastructure;

public sealed class BillingRepository(LuyPosDbContext db) : IBillingRepository, ITableSettlement
{
    public async Task<TableSettlement?> SummaryAsync(long sessionId, CancellationToken ct)
    {
        var invoice = await db.Set<Invoice>().AsNoTracking().Where(x => x.TableSessionId == sessionId)
            .Select(x => new
            {
                x.Currency, x.Subtotal, x.Tax, x.ServiceCharge, x.Total, x.Discount, x.CheckedOutAt,
                Paid = x.Payments.Where(p => p.Status == PaymentStatus.SUCCESS).Sum(p => p.Amount) -
                    x.Payments.SelectMany(p => p.Refunds).Sum(r => r.Amount)
            }).SingleOrDefaultAsync(ct);
        return invoice is null ? null : new TableSettlement(invoice.Currency,
            new OrderAmounts(invoice.Subtotal, invoice.Tax, invoice.ServiceCharge, invoice.Total), invoice.Discount,
            invoice.Paid, invoice.CheckedOutAt.HasValue ? 0 : invoice.Total - invoice.Paid);
    }

    public Task<Invoice?> InvoiceAsync(long id, bool track, CancellationToken ct) =>
        Detailed(track).SingleOrDefaultAsync(x => x.Id == id, ct);

    public Task<Invoice?> ForSessionAsync(long sessionId, bool track, CancellationToken ct) =>
        Detailed(track).SingleOrDefaultAsync(x => x.TableSessionId == sessionId, ct);

    public async Task<(Invoice[] Items, int Total)> ListAsync(int page, CancellationToken ct, string? search = null)
    {
        const int size = 25;
        var query = db.Set<Invoice>().AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToUpperInvariant();
            var prefixed = term.StartsWith("INV-", StringComparison.Ordinal);
            var hasId = long.TryParse(prefixed ? term[4..] : term, out var id) && id > 0;
            query = prefixed
                ? query.Where(x => hasId && x.Id == id)
                : query.Where(x => (hasId && x.Id == id) || x.TableNumber.ToUpper().Contains(term));
        }
        var total = await query.CountAsync(ct);
        var rows = await query.AsSplitQuery().Include(x => x.Payments).ThenInclude(p => p.Refunds)
            .OrderByDescending(x => x.Id).Skip((page - 1) * size).Take(size).ToArrayAsync(ct);
        return (rows, total);
    }

    public Task<GuestOrder[]> OrdersAsync(long sessionId, bool track, CancellationToken ct)
    {
        var orders = db.Set<GuestOrder>().Where(x => x.DeletedAt == null && x.TableSessionId == sessionId &&
            x.Status != OrderStatus.REJECTED && x.Status != OrderStatus.CANCELLED);
        return (track ? orders : orders.AsNoTracking()).AsSplitQuery()
            .Include(x => x.Items.Where(i => i.DeletedAt == null).OrderBy(i => i.Id))
            .ThenInclude(x => x.Modifiers.Where(m => m.DeletedAt == null).OrderBy(m => m.Id))
            .OrderBy(x => x.Id).ToArrayAsync(ct);
    }

    public async Task<RestaurantSetting> SettingsAsync(CancellationToken ct)
    {
        var settings = await db.RestaurantSettings.AsNoTracking().SingleAsync(x => x.Id == RestaurantSetting.SingletonId, ct);
        var address = await db.Branches.Where(x => x.Id == db.ActiveBranchId).Select(x => x.Address).SingleOrDefaultAsync(ct);
        if (!string.IsNullOrWhiteSpace(address)) settings.Address = address;
        return settings;
    }

    public Task<bool> ReferenceUsedAsync(TenderMethod method, string reference, CancellationToken ct) =>
        db.Set<Payment>().AnyAsync(x => x.Method == method && x.Reference == reference && x.Status == PaymentStatus.SUCCESS, ct);

    public Task<bool> RefundReferenceUsedAsync(TenderMethod method, string reference, CancellationToken ct) =>
        db.Set<Payment>().Where(p => p.Method == method).SelectMany(x => x.Refunds).AnyAsync(r => r.Reference == reference, ct);

    public void Add(Invoice invoice) => db.Add(invoice);

    private IQueryable<Invoice> Detailed(bool track)
    {
        var rows = db.Set<Invoice>().AsQueryable();
        return (track ? rows : rows.AsNoTracking()).AsSplitQuery().Include(x => x.Items)
            .Include(x => x.Payments).ThenInclude(p => p.Allocations)
            .Include(x => x.Payments).ThenInclude(p => p.Refunds).ThenInclude(r => r.Allocations);
    }
}

