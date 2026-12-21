using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Inventory.Application;
using LuyPOS.Api.Modules.Inventory.Domain;
using LuyPOS.Api.Modules.Ordering.Domain;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Inventory.Infrastructure;

public sealed class InventoryRepository(LuyPosDbContext db) : IInventoryRepository, IStockLedger
{
    public async Task LockAsync(CancellationToken ct) =>
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(241017, 2)", ct);

    public Task<Dictionary<long, Product>> ProductsAsync(long[] ids, CancellationToken ct) =>
        db.Products.Where(x => ids.Contains(x.Id) && x.DeletedAt == null).ToDictionaryAsync(x => x.Id, ct);

    public Task<bool> HasReservedOrReturnableOrdersAsync(long productId, CancellationToken ct) =>
        db.Set<OrderItem>().AnyAsync(x => x.ProductId == productId && x.DeletedAt == null &&
            x.StockMode == StockTrackingMode.DIRECT && (x.Status == OrderStatus.PENDING || x.Status == OrderStatus.CONFIRMED), ct);

    public Task<bool> HasDraftPurchasesAsync(long productId, CancellationToken ct) =>
        db.Set<Purchase>().Where(p => p.Status == PurchaseStatus.DRAFT).AnyAsync(p => p.Items.Any(x => x.ProductId == productId), ct);

    public async Task<(Product[] Rows, int Total)> StockAsync(StockQuery query, CancellationToken ct)
    {
        var rows = Tracked;
        if (!query.IncludeInactive) rows = rows.Where(x => x.IsActive);
        if (query.LowStock) rows = rows.Where(x => x.IsActive && x.QuantityOnHand <= x.ReorderLevel);
        if (Search(query) is { } term)
            rows = rows.Where(x => x.Name.ToLower().Contains(term) || x.Sku.ToLower().Contains(term) || (x.NameKh != null && x.NameKh.Contains(term)));
        var page = await PageAsync(rows.OrderBy(x => x.Name).ThenBy(x => x.Id), query, ct);
        return (page.Items, page.Total);
    }

    public async Task<(int Low, decimal? Value, int Uncosted)> OverviewAsync(bool viewCost, CancellationToken ct)
    {
        var low = await Tracked.CountAsync(x => x.IsActive && x.QuantityOnHand <= x.ReorderLevel, ct);
        if (!viewCost) return (low, null, 0);
        var value = await Tracked.SumAsync(x => x.QuantityOnHand * x.CostPrice, ct);
        var missing = await Tracked.CountAsync(x => x.QuantityOnHand > 0 && x.CostPrice == 0, ct);
        return (low, value, missing);
    }

    public Task<InventoryPage<MovementView>> MovementsAsync(MovementQuery query, CancellationToken ct)
    {
        var rows = db.Set<StockMovement>().AsNoTracking();
        if (query.ProductId is { } product) rows = rows.Where(x => x.ProductId == product);
        if (Enum.TryParse<StockMovementKind>(query.Kind, out var kind)) rows = rows.Where(x => x.Kind == kind);
        if (Search(query) is { } term)
            rows = rows.Where(x => x.Sku.ToLower().Contains(term) || x.ProductName.ToLower().Contains(term));
        return PageAsync(MovementRows(rows.OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id)), query, ct);
    }

    public Task<MovementView> MovementAsync(long id, CancellationToken ct) =>
        MovementRows(db.Set<StockMovement>().AsNoTracking().Where(x => x.Id == id)).SingleAsync(ct);

    public Task<StockMovement?> ChangeAsync(long employeeId, Guid key, CancellationToken ct) =>
        db.Set<StockMovement>().AsNoTracking().SingleOrDefaultAsync(x => x.EmployeeId == employeeId && x.RequestKey == key, ct);

    public Task<InventoryPage<SupplierView>> SuppliersAsync(SupplierQuery query, CancellationToken ct)
    {
        var rows = db.Set<Supplier>().AsNoTracking();
        if (!query.IncludeInactive) rows = rows.Where(x => x.IsActive);
        if (Search(query) is { } term) rows = rows.Where(x => x.Code.ToLower().Contains(term) || x.Name.ToLower().Contains(term));
        return PageAsync(rows.OrderBy(x => x.Name).ThenBy(x => x.Id).Select(x =>
            new SupplierView(x.Id, x.Code, x.Name, x.Contact, x.Email, x.Phone, x.Address, x.IsActive)), query, ct);
    }

    public Task<Supplier?> SupplierAsync(long id, CancellationToken ct) =>
        db.Set<Supplier>().SingleOrDefaultAsync(x => x.Id == id, ct);

    public Task<bool> SupplierCodeInUseAsync(string code, long except, CancellationToken ct) =>
        db.Set<Supplier>().AnyAsync(x => x.Code == code && x.Id != except, ct);

    public Task<bool> SupplierHasDraftsAsync(long supplierId, CancellationToken ct) =>
        db.Set<Purchase>().AnyAsync(x => x.SupplierId == supplierId && x.Status == PurchaseStatus.DRAFT, ct);

    public Task<InventoryPage<PurchaseListItem>> PurchasesAsync(PurchaseQuery query, CancellationToken ct)
    {
        var rows = db.Set<Purchase>().AsNoTracking();
        if (query.SupplierId is { } supplier) rows = rows.Where(x => x.SupplierId == supplier);
        if (Enum.TryParse<PurchaseStatus>(query.Status, out var status)) rows = rows.Where(x => x.Status == status);
        if (Search(query) is { } term)
            rows = rows.Where(x => x.SupplierName.ToLower().Contains(term) || (x.Reference != null && x.Reference.ToLower().Contains(term)));
        return PageAsync(rows.OrderByDescending(x => x.Id).Select(x =>
            new PurchaseListItem(x.Id, PurchaseService.Number(x.Id), x.SupplierId, x.SupplierName, x.Reference,
                x.PurchaseDate, x.Status.ToString(), x.Currency, x.Total, x.ReceivedAt)), query, ct);
    }

    public Task<Purchase?> PurchaseAsync(long id, bool track, CancellationToken ct) =>
        Detail(track).SingleOrDefaultAsync(x => x.Id == id, ct);

    public Task<Purchase?> PurchaseByKeyAsync(long employeeId, Guid key, CancellationToken ct) =>
        Detail(false).SingleOrDefaultAsync(x => x.CreatedByUserId == employeeId && x.RequestKey == key, ct);

    public Task<bool> ReferenceInUseAsync(long supplierId, string reference, long except, CancellationToken ct) =>
        db.Set<Purchase>().AnyAsync(x => x.SupplierId == supplierId && x.Reference == reference && x.Id != except &&
            x.Status != PurchaseStatus.CANCELLED, ct);

    public Task<string> CurrencyAsync(CancellationToken ct) =>
        db.RestaurantSettings.Where(x => x.Id == RestaurantSetting.SingletonId).Select(x => x.Currency).SingleAsync(ct);

    public void Add(Supplier supplier) => db.Add(supplier);
    public void Add(Purchase purchase) => db.Add(purchase);
    public void Add(StockMovement movement) => db.Add(movement);

    public void Audit(long employeeId, string action, string key, long id) =>
        db.AuditLogs.Add(AccessChangeAudit.Create(employeeId, action, key, id));

    private IQueryable<Product> Tracked => db.Products.AsNoTracking().Where(x => x.DeletedAt == null && x.StockTrackingMode == StockTrackingMode.DIRECT);

    private IQueryable<Purchase> Detail(bool track)
    {
        var rows = db.Set<Purchase>().AsQueryable();
        return (track ? rows : rows.AsNoTracking()).Include(x => x.Items.OrderBy(i => i.Id));
    }

    private IQueryable<MovementView> MovementRows(IQueryable<StockMovement> rows) => rows.Select(x =>
        new MovementView(x.Id, x.ProductId, x.Sku, x.ProductName, x.Kind.ToString(), x.QuantityChange, x.BalanceAfter,
            x.Reason, x.OrderId, x.OrderItemId, db.Set<PurchaseItem>().Where(i => i.Id == x.PurchaseItemId)
                .Select(i => (long?)i.PurchaseId).SingleOrDefault(), x.EmployeeId,
            db.Users.Where(u => u.Id == x.EmployeeId).Select(u => u.Name).SingleOrDefault(), x.CreatedAt));

    private static string? Search(InventoryQuery query) => CatalogRules.Optional(query.Search)?.ToLowerInvariant();

    private static async Task<InventoryPage<T>> PageAsync<T>(IQueryable<T> rows, InventoryQuery query, CancellationToken ct)
    {
        var count = await rows.CountAsync(ct);
        var items = await rows.Skip((query.Page - 1) * query.PageSize).Take(query.PageSize).ToArrayAsync(ct);
        return new InventoryPage<T>(items, query.Page, query.PageSize, count);
    }
}

