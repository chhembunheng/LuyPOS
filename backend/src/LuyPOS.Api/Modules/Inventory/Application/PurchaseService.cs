using LuyPOS.Api.Modules.Catalog.Application;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Inventory.Domain;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Inventory.Application;

public sealed class PurchaseService(ICatalogRepository transaction, IInventoryRepository repository, IStockLedger ledger,
    IWorkspaceUpdates updates, TimeProvider clock)
{
    public Task<InventoryPage<PurchaseListItem>> ListAsync(PurchaseQuery query, CancellationToken ct) => repository.PurchasesAsync(query, ct);

    public async Task<PurchaseView> GetAsync(long id, CancellationToken ct) => View(await FindAsync(id, false, ct));

    public Task<PurchaseView> SaveAsync(long? id, PurchaseRequest request, long employeeId, CancellationToken ct) =>
        transaction.WriteAsync(async () =>
        {
            if ((!id.HasValue && request.RequestKey == Guid.Empty) || request.PurchaseDate == default ||
                request.Items.Any(x => x is null) || request.Items.Select(x => x.ProductId).Distinct().Count() != request.Items.Length)
                throw new RequestValidationException(["Provide a purchase date, a request key, and distinct products."]);

            var reference = CatalogRules.Optional(request.Reference)?.ToUpperInvariant();
            var notes = CatalogRules.Optional(request.Notes);
            var fingerprint = RequestFingerprint.Create(new { request.SupplierId, reference, request.PurchaseDate, notes, request.Items });
            if (!id.HasValue && await repository.PurchaseByKeyAsync(employeeId, request.RequestKey, ct) is { } prior)
            {
                if (prior.RequestFingerprint != fingerprint)
                    throw new ConflictException("This request key already belongs to a different purchase.");
                return View(prior);
            }
            var purchase = id is { } key ? await FindAsync(key, true, ct) :
                new Purchase { CreatedByUserId = employeeId, RequestKey = request.RequestKey, RequestFingerprint = fingerprint };
            if (id.HasValue) purchase.CheckDraft(request.Revision ?? 0);
            var supplier = await ActiveSupplierAsync(request.SupplierId, ct);
            if (reference is not null && await repository.ReferenceInUseAsync(supplier.Id, reference, purchase.Id, ct))
                throw new ConflictException("A purchase with this supplier reference already exists.");
            var productMap = await TrackedProductsAsync(request.Items.Select(x => x.ProductId).ToArray(), ct);
            var currency = await repository.CurrencyAsync(ct);
            if (id.HasValue && purchase.Currency != currency)
                throw new ConflictException("The restaurant currency changed. Cancel this draft and create another in the current currency.");

            var items = request.Items.Select(input =>
            {
                if (!CatalogRules.ValidMoney(input.UnitCost))
                    throw new RequestValidationException(["Unit cost must be nonnegative with at most two decimal places."]);
                var total = decimal.Round(input.UnitCost * input.Quantity, currency == "KHR" ? 0 : 2, MidpointRounding.AwayFromZero);
                var product = productMap[input.ProductId];
                return new PurchaseItem { ProductId = product.Id, Sku = product.Sku, ProductName = product.Name,
                    Quantity = input.Quantity, UnitCost = input.UnitCost, Total = total };
            }).ToArray();

            var total = items.Sum(x => x.Total);
            if (!CatalogRules.ValidMoney(total))
                throw new RequestValidationException(["The purchase total exceeds the supported amount."]);
            purchase.SupplierId = supplier.Id;
            purchase.SupplierCode = supplier.Code;
            purchase.SupplierName = supplier.Name;
            purchase.Reference = reference;
            purchase.PurchaseDate = request.PurchaseDate;
            purchase.Notes = notes;
            purchase.Currency = currency;
            purchase.Total = total;
            var requestedProducts = items.Select(x => x.ProductId).ToHashSet();
            foreach (var removed in purchase.Items.Where(x => !requestedProducts.Contains(x.ProductId)).ToArray())
                purchase.Items.Remove(removed);
            var existing = purchase.Items.ToDictionary(x => x.ProductId);
            foreach (var item in items)
            {
                if (!existing.TryGetValue(item.ProductId, out var line))
                {
                    purchase.Items.Add(item);
                    continue;
                }
                line.Sku = item.Sku;
                line.ProductName = item.ProductName;
                line.Quantity = item.Quantity;
                line.UnitCost = item.UnitCost;
                line.Total = item.Total;
            }
            if (id.HasValue) purchase.Revision++;
            else repository.Add(purchase);

            await transaction.SaveAsync(ct);
            repository.Audit(employeeId, id.HasValue ? "purchase.update" : "purchase.create", "purchase_id", purchase.Id);
            await transaction.SaveAsync(ct);
            return View(purchase);
        }, ct);

    public async Task<PurchaseView> ReceiveAsync(long id, int revision, long employeeId, CancellationToken ct)
    {
        var (view, received) = await transaction.WriteAsync(async () =>
        {
            var purchase = await FindAsync(id, true, ct);
            if (purchase.Status == PurchaseStatus.RECEIVED) return (View(purchase), false);
            purchase.CheckDraft(revision);
            await ActiveSupplierAsync(purchase.SupplierId, ct);
            if (purchase.Currency != await repository.CurrencyAsync(ct))
                throw new ConflictException("The restaurant currency changed. Cancel this draft and create another in the current currency.");
            var products = await TrackedProductsAsync(purchase.Items.Select(x => x.ProductId).ToArray(), ct);
            foreach (var item in purchase.Items)
            {
                var product = products[item.ProductId];
                var cost = item.AverageCost(product);
                var movement = StockMovement.Apply(product, StockMovementKind.PURCHASE, item.Quantity, employeeId);
                movement.PurchaseItemId = item.Id;
                product.CostPrice = cost;
                ledger.Add(movement);
            }
            purchase.Receive(employeeId, clock.GetUtcNow().UtcDateTime);
            repository.Audit(employeeId, "purchase.receive", "purchase_id", purchase.Id);
            await transaction.SaveAsync(ct);
            return (View(purchase), true);
        }, ct);
        if (received) await updates.PublishAsync(new WorkspaceChange(Inventory: true));
        return view;
    }

    public Task<PurchaseView> CancelAsync(long id, PurchaseActionRequest request, long employeeId, CancellationToken ct) =>
        transaction.WriteAsync(async () =>
        {
            var purchase = await FindAsync(id, true, ct);
            if (purchase.Status == PurchaseStatus.CANCELLED) return View(purchase);
            purchase.CheckDraft(request.Revision);
            var reason = CatalogRules.Optional(request.Reason)
                ?? throw new RequestValidationException(["Enter a cancellation reason."]);
            purchase.Cancel(employeeId, clock.GetUtcNow().UtcDateTime, reason);
            repository.Audit(employeeId, "purchase.cancel", "purchase_id", purchase.Id);
            await transaction.SaveAsync(ct);
            return View(purchase);
        }, ct);

    internal static string Number(long id) => $"PUR-{id:D8}";

    private async Task<Dictionary<long, Product>> TrackedProductsAsync(long[] ids, CancellationToken ct)
    {
        var products = await ledger.ProductsAsync(ids, ct);
        if (products.Count != ids.Length || products.Values.Any(x => !x.IsActive || x.StockTrackingMode != StockTrackingMode.DIRECT))
            throw new ConflictException("Purchases require active products with DIRECT stock tracking.");
        return products;
    }

    private async Task<Supplier> ActiveSupplierAsync(long id, CancellationToken ct) =>
        await repository.SupplierAsync(id, ct) is { IsActive: true } supplier ? supplier
            : throw new ConflictException("Choose an active supplier.");

    private async Task<Purchase> FindAsync(long id, bool track, CancellationToken ct) =>
        await repository.PurchaseAsync(id, track, ct) ?? throw new NotFoundException("Purchase was not found.");

    private static PurchaseView View(Purchase x) => new(x.Id, Number(x.Id), x.SupplierId, x.SupplierCode, x.SupplierName, x.Reference,
        x.PurchaseDate, x.Notes, x.Currency, x.Total, x.Status.ToString(), x.Revision, x.CreatedByUserId, x.CreatedAt,
        x.ReceivedByUserId, x.ReceivedAt, x.CancelledByUserId, x.CancelledAt, x.CancellationReason,
        x.Items.OrderBy(i => i.Id).Select(i => new PurchaseLineView(i.Id, i.ProductId, i.Sku, i.ProductName, i.Quantity, i.UnitCost, i.Total)).ToArray());
}

