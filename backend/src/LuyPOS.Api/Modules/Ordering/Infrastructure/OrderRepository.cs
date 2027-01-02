using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Ordering.Application;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Modules.Ordering.Domain;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using LuyPOS.Api.Shared.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Ordering.Infrastructure;

public sealed class OrderRepository(LuyPosDbContext db) : IOrderRepository, ITableOrders
{
    public async Task LockCatalogAsync(CancellationToken ct) =>
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock_shared(241017, 2)", ct);

    public Task<OrderingSettings> SettingsAsync(CancellationToken ct) => db.RestaurantSettings.AsNoTracking()
        .Where(x => x.Id == RestaurantSetting.SingletonId)
        .Select(x => new OrderingSettings(new PricingTerms(x.Currency, x.UsdToKhrRate, x.TaxPercent, x.ServiceChargePercent),
            x.NameEn, x.NameKh, x.LogoUrl, x.DefaultLanguage, x.EnabledLanguages, x.AutoConfirmOrders)).SingleAsync(ct);

    public Task<PricingTerms?> SessionTermsAsync(long sessionId, CancellationToken ct) =>
        Chargeable(sessionId).OrderBy(x => x.Id)
            .Select(x => new PricingTerms(x.Currency, x.UsdToKhrRate, x.TaxPercent, x.ServiceChargePercent)).FirstOrDefaultAsync(ct);

    public Task<MenuCategory[]> CategoriesAsync(CancellationToken ct) => db.Set<ProductCategory>().AsNoTracking()
        .Where(cat => cat.IsActive && cat.DeletedAt == null && Menu.Any(x => x.CategoryId == cat.Id))
        .OrderBy(x => x.DisplayOrder).ThenBy(x => x.Name).ThenBy(x => x.Id)
        .Select(x => new MenuCategory(x.Id, x.Name, x.NameKh)).ToArrayAsync(ct);

    public async Task<MenuRows> PageMenuAsync(MenuQuery query, int pageSize, CancellationToken ct)
    {
        var rows = Menu;
        if (query.FavoriteIds is { } favorites)
            rows = rows.Where(x => favorites.Contains(x.Id));
        if (query.CategoryId is { } category)
            rows = rows.Where(x => x.CategoryId == category);
        if (CatalogRules.Optional(query.Search) is { } search)
        {
            var term = search.ToLowerInvariant();
            rows = rows.Where(x => x.Name.ToLower().Contains(term) || (x.NameKh != null && x.NameKh.Contains(term)));
        }

        var total = await rows.CountAsync(ct);
        var items = await rows.OrderByDescending(x => x.IsFeatured).ThenBy(x => x.DisplayOrder).ThenBy(x => x.Name).ThenBy(x => x.Id)
            .Skip((query.Page - 1) * pageSize).Take(pageSize).ToArrayAsync(ct);
        return new MenuRows(items, total);
    }

    public Task<Product[]> ProductsAsync(long[] ids, CancellationToken ct) => Menu.Where(x => ids.Contains(x.Id))
        .Include(x => x.ModifierGroups.Where(link => link.DeletedAt == null))
        .AsSplitQuery().ToArrayAsync(ct);

    public async Task<ProductOptions> OptionsAsync(Product[] products, CancellationToken ct)
    {
        var ids = products.Select(x => x.Id).ToArray();
        var groups = products.SelectMany(x => x.ModifierGroups).Select(x => x.ModifierGroupId).Distinct().ToArray();
        var variants = await db.Set<ProductVariant>().AsNoTracking()
            .Where(x => x.IsActive && x.DeletedAt == null && ids.Contains(x.ProductId))
            .OrderBy(x => x.DisplayOrder).ThenBy(x => x.Id).ToArrayAsync(ct);
        var modifiers = groups.Length == 0 ? [] : await db.Set<ModifierGroup>().AsNoTracking()
            .Where(x => x.IsActive && x.DeletedAt == null && groups.Contains(x.Id))
            .Include(x => x.Options.Where(o => o.IsActive && o.DeletedAt == null)).ToArrayAsync(ct);
        return new ProductOptions(variants, modifiers);
    }

    public Task<Dictionary<long, long>> ReservedAsync(long[] ids, CancellationToken ct, long? excludingOrder = null) => db.Set<OrderItem>().AsNoTracking()
        .Where(x => x.DeletedAt == null && x.Status == OrderStatus.PENDING && x.StockMode == StockTrackingMode.DIRECT &&
            (!excludingOrder.HasValue || x.OrderId != excludingOrder) &&
            ids.Contains(x.ProductId) && Orders.Any(o => o.Id == x.OrderId && o.Status == OrderStatus.PENDING))
        .GroupBy(x => x.ProductId).Select(x => new { Id = x.Key, Quantity = x.Sum(line => (long)line.Quantity) })
        .ToDictionaryAsync(x => x.Id, x => x.Quantity, ct);

    public Task<GuestOrder?> ByKeyAsync(long guestId, Guid key, CancellationToken ct) =>
        WithItems(Orders.AsNoTracking()).SingleOrDefaultAsync(x => x.GuestId == guestId && x.IdempotencyKey == key, ct);

    public Task<GuestOrder?> StaffKeyAsync(long employeeId, Guid key, CancellationToken ct) =>
        WithItems(Orders.AsNoTracking()).SingleOrDefaultAsync(x => x.EnteredByUserId == employeeId && x.IdempotencyKey == key, ct);

    public Task<int> RecentOrdersAsync(long guestId, DateTime cutoff, CancellationToken ct) =>
        Orders.CountAsync(x => x.GuestId == guestId && x.CreatedAt > cutoff, ct);

    public Task<GuestOrder?> FindAsync(long id, CancellationToken ct) => WithItems(Orders).SingleOrDefaultAsync(x => x.Id == id, ct);

    public async Task<(GuestOrder[] Items, int Total)> ListAsync(OrderListQuery query, int size, long? guestId,
        long? sessionId, CancellationToken ct)
    {
        var rows = Orders.AsNoTracking();
        if (guestId is { } guest)
            rows = rows.Where(x => x.GuestId == guest && x.TableSessionId == sessionId);
        else if (query.SessionId is { } staffSession)
            rows = rows.Where(x => x.TableSessionId == staffSession);
        if (Enum.TryParse<OrderStatus>(query.Status, out var status))
            rows = rows.Where(x => x.Status == status);
        if (CatalogRules.Optional(query.Table) is { } table)
        {
            var term = table.ToUpperInvariant();
            rows = rows.Where(x => x.TableNumber.Contains(term));
        }
        if (CatalogRules.Optional(query.Search) is { } search)
        {
            var term = search.ToUpperInvariant();
            var prefixed = term.StartsWith('#');
            var hasId = long.TryParse(prefixed ? term[1..] : term, out var id) && id > 0;
            rows = prefixed
                ? rows.Where(x => hasId && x.Id == id)
                : rows.Where(x => (hasId && x.Id == id) || x.TableNumber.ToUpper().Contains(term));
        }
        var total = await rows.CountAsync(ct);
        var items = await WithItems(rows.OrderByDescending(x => x.Id).Skip((query.Page - 1) * size).Take(size)).ToArrayAsync(ct);
        return (items, total);
    }

    public async Task<(int Count, string? Currency, OrderAmounts Amounts)> BillAsync(long sessionId, CancellationToken ct)
    {
        var summary = await Chargeable(sessionId).GroupBy(x => x.TableSessionId)
            .Select(x => new { Count = x.Count(), Currency = x.Min(o => o.Currency),
                Subtotal = x.Sum(o => o.AdjustedSubtotal ?? o.Subtotal), Tax = x.Sum(o => o.AdjustedTax ?? o.Tax),
                ServiceCharge = x.Sum(o => o.AdjustedServiceCharge ?? o.ServiceCharge), Total = x.Sum(o => o.AdjustedTotal ?? o.Total) }).SingleOrDefaultAsync(ct);
        return summary is null ? (0, null, new OrderAmounts(0, 0, 0, 0)) :
            (summary.Count, summary.Currency, new OrderAmounts(summary.Subtotal, summary.Tax, summary.ServiceCharge, summary.Total));
    }

    public void Add(GuestOrder order) => db.Add(order);

    public void AuditRejection(long employeeId, long orderId) =>
        db.AuditLogs.Add(AccessChangeAudit.Create(employeeId, "order.reject", "order_id", orderId));

    public Task SaveAsync(CancellationToken ct) => db.SaveChangesAsync(ct);

    public async Task EnsureCanCloseAsync(long sessionId, CancellationToken ct)
    {
        if (await Chargeable(sessionId).AnyAsync(ct))
            throw new ConflictException("This table has unsettled orders and cannot be closed or cancelled.");
    }

    public async Task MergeAsync(long sourceId, long targetId, CancellationToken ct)
    {
        var sourceTerms = await SessionTermsAsync(sourceId, ct);
        var targetTerms = await SessionTermsAsync(targetId, ct);
        if (sourceTerms is not null && targetTerms is not null && sourceTerms.Currency != targetTerms.Currency)
            throw new ConflictException("Tables with orders in different currencies cannot be merged.");
        await Orders.Where(x => x.TableSessionId == sourceId)
            .ExecuteUpdateAsync(x => x.SetProperty(order => order.TableSessionId, targetId), ct);
    }

    public Task<long[]> StationsAsync(long sessionId, CancellationToken ct) => db.Set<OrderItem>().AsNoTracking()
        .Where(x => x.StationId.HasValue && x.DeletedAt == null &&
            Chargeable(sessionId).Any(order => order.Id == x.OrderId))
        .Select(x => x.StationId!.Value).Distinct().ToArrayAsync(ct);

    private IQueryable<GuestOrder> Orders => db.Set<GuestOrder>().Where(x => x.DeletedAt == null);
    private IQueryable<GuestOrder> Chargeable(long sessionId) =>
        Orders.Where(x => x.TableSessionId == sessionId && x.Status != OrderStatus.REJECTED && x.Status != OrderStatus.CANCELLED);

    private IQueryable<Product> Menu => db.Products.AsNoTracking().Where(x => x.IsActive && x.DeletedAt == null &&
        (x.CategoryId == null || db.Set<ProductCategory>().Any(cat => cat.Id == x.CategoryId && cat.IsActive && cat.DeletedAt == null)) &&
        (x.StationId == null || db.Set<PreparationStation>().Any(station => station.Id == x.StationId &&
            station.IsActive && station.DeletedAt == null)));

    private static IQueryable<GuestOrder> WithItems(IQueryable<GuestOrder> orders) =>
        orders.AsSplitQuery().Include(x => x.Items.OrderBy(item => item.Id)).ThenInclude(x => x.Modifiers.OrderBy(modifier => modifier.Id));
}
