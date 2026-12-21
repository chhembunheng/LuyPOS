using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Inventory.Domain;

namespace LuyPOS.Api.Modules.Inventory.Application;

public interface IStockLedger
{
    // The caller owns the transaction. Order operations acquire the dining lock first.
    Task LockAsync(CancellationToken ct);
    Task<Dictionary<long, Product>> ProductsAsync(long[] ids, CancellationToken ct);
    Task<bool> HasReservedOrReturnableOrdersAsync(long productId, CancellationToken ct);
    Task<bool> HasDraftPurchasesAsync(long productId, CancellationToken ct);
    void Add(StockMovement movement);
}

