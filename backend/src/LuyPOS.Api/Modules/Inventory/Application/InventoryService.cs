using LuyPOS.Api.Modules.Catalog.Application;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Inventory.Domain;
using LuyPOS.Api.Modules.Ordering.Application;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Inventory.Application;

public sealed class InventoryService(ICatalogRepository transaction, IInventoryRepository repository,
    IStockLedger ledger, IOrderRepository orders, IWorkspaceUpdates updates)
{
    public async Task<StockPage> StockAsync(StockQuery query, bool viewCost, CancellationToken ct)
    {
        var (products, total) = await repository.StockAsync(query, ct);
        var reserved = await orders.ReservedAsync(products.Select(x => x.Id).ToArray(), ct);
        var summary = await repository.OverviewAsync(viewCost, ct);
        return new StockPage(products.Select(x =>
        {
            var held = reserved.GetValueOrDefault(x.Id);
            return new StockRow(x.Id, x.Sku, x.Name, x.NameKh, x.IsActive, x.QuantityOnHand, x.ReorderLevel, held,
                Math.Max(0, x.QuantityOnHand - held), x.IsActive && x.QuantityOnHand <= x.ReorderLevel,
                viewCost ? x.CostPrice : null, viewCost ? x.QuantityOnHand * x.CostPrice : null);
        }).ToArray(), query.Page, query.PageSize, total, summary.Low, await repository.CurrencyAsync(ct),
            summary.Value, viewCost ? summary.Uncosted : null);
    }

    public Task<InventoryPage<MovementView>> HistoryAsync(MovementQuery query, CancellationToken ct) =>
        repository.MovementsAsync(query, ct);

    public async Task<StockChangeResult> AdjustAsync(StockChangeRequest request, long employeeId, CancellationToken ct)
    {
        var kind = CatalogRules.Parse<StockMovementKind>(request.Kind, "stock movement type");
        var reason = CatalogRules.Optional(request.Reason);
        if (request.RequestKey == Guid.Empty || reason is null || request.QuantityChange == 0 ||
            kind is not (StockMovementKind.ADJUSTMENT or StockMovementKind.DAMAGE or StockMovementKind.EXPIRED) ||
            (kind != StockMovementKind.ADJUSTMENT && request.QuantityChange > 0))
            throw new RequestValidationException(["Enter a reason, a valid movement type, and a nonzero quantity. Damage and expiry reduce stock."]);

        var (id, replayed) = await transaction.WriteAsync(async () =>
        {
            var prior = await repository.ChangeAsync(employeeId, request.RequestKey, ct);
            if (prior is not null)
            {
                if (prior.ProductId != request.ProductId || prior.Kind != kind || prior.Reason != reason || prior.QuantityChange != request.QuantityChange)
                    throw new ConflictException("This stock request key already belongs to a different change.");
                return (prior.Id, true);
            }

            var products = await ledger.ProductsAsync([request.ProductId], ct);
            if (!products.TryGetValue(request.ProductId, out var product))
                throw new NotFoundException("Product was not found.");
            if (request.QuantityChange < 0)
            {
                var reserved = await orders.ReservedAsync([product.Id], ct);
                if ((long)product.QuantityOnHand + request.QuantityChange < reserved.GetValueOrDefault(product.Id))
                    throw new ConflictException("The adjustment exceeds available stock. Resolve pending reservations first.");
            }
            var movement = StockMovement.Apply(product, kind, request.QuantityChange, employeeId);
            movement.Reason = reason;
            movement.RequestKey = request.RequestKey;
            ledger.Add(movement);
            await transaction.SaveAsync(ct);
            repository.Audit(employeeId, "inventory.adjust", "stock_movement_id", movement.Id);
            await transaction.SaveAsync(ct);
            return (movement.Id, false);
        }, ct);
        if (!replayed) await updates.PublishAsync(new WorkspaceChange(Inventory: true));
        return new StockChangeResult(await repository.MovementAsync(id, ct), replayed);
    }
}

