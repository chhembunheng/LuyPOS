using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Inventory.Domain;

namespace LuyPOS.Api.Modules.Inventory.Application;

public interface IInventoryRepository
{
    Task<(Product[] Rows, int Total)> StockAsync(StockQuery query, CancellationToken ct);
    Task<(int Low, decimal? Value, int Uncosted)> OverviewAsync(bool viewCost, CancellationToken ct);
    Task<InventoryPage<MovementView>> MovementsAsync(MovementQuery query, CancellationToken ct);
    Task<MovementView> MovementAsync(long id, CancellationToken ct);
    Task<StockMovement?> ChangeAsync(long employeeId, Guid key, CancellationToken ct);
    Task<InventoryPage<SupplierView>> SuppliersAsync(SupplierQuery query, CancellationToken ct);
    Task<Supplier?> SupplierAsync(long id, CancellationToken ct);
    Task<bool> SupplierCodeInUseAsync(string code, long except, CancellationToken ct);
    Task<bool> SupplierHasDraftsAsync(long supplierId, CancellationToken ct);
    Task<InventoryPage<PurchaseListItem>> PurchasesAsync(PurchaseQuery query, CancellationToken ct);
    Task<Purchase?> PurchaseAsync(long id, bool track, CancellationToken ct);
    Task<Purchase?> PurchaseByKeyAsync(long employeeId, Guid key, CancellationToken ct);
    Task<bool> ReferenceInUseAsync(long supplierId, string reference, long except, CancellationToken ct);
    Task<string> CurrencyAsync(CancellationToken ct);
    void Add(Supplier supplier);
    void Add(Purchase purchase);
    void Audit(long employeeId, string action, string key, long id);
}

