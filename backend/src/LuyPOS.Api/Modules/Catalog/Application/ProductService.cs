using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Inventory.Application;
using LuyPOS.Api.Modules.Inventory.Domain;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Catalog.Application;

public sealed class ProductService(IProductRepository products, ICatalogRepository catalog, IStockLedger stock) : IProductService
{
    public async Task<IReadOnlyList<ProductResponse>> GetAllAsync(CancellationToken cancellationToken = default) =>
        (await products.GetAllActiveAsync(cancellationToken)).Select(ToResponse).ToArray();

    public async Task<CatalogPage<ProductResponse>> GetPageAsync(ProductListQuery query, CancellationToken ct) =>
        CatalogDefinitionService.Map(await products.GetPageAsync(query, ct), ToResponse);

    public Task<ProductOptions> GetOptionsAsync(CancellationToken ct) => catalog.ProductOptionsAsync(ct);

    public async Task<ProductResponse> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
        ToResponse(await RequireProductAsync(id, cancellationToken));

    public Task<ProductResponse> CreateAsync(CreateProductRequest request, long employeeId, bool canManageStock, CancellationToken cancellationToken = default) =>
        catalog.WriteAsync(async () =>
        {
            var product = new Product();
            await SetProductAsync(product, request.Sku, request.Name, request.Description, request.UnitPrice, request.CostPrice,
                request.QuantityOnHand, request.ReorderLevel, request.IsActive, request.Catalog, cancellationToken);
            await products.AddAsync(product, cancellationToken);
            if (product.StockTrackingMode == StockTrackingMode.DIRECT)
                AddOpening(product, employeeId, canManageStock);
            await products.SaveChangesAsync(cancellationToken);
            return ToResponse(product);
        }, cancellationToken);

    public Task<ProductResponse> UpdateAsync(long id, UpdateProductRequest request, long employeeId, bool canManageStock,
        CancellationToken cancellationToken = default) =>
        catalog.WriteAsync(async () =>
        {
            var product = await RequireProductAsync(id, cancellationToken);
            var tracked = product.StockTrackingMode == StockTrackingMode.DIRECT;
            var quantity = request.QuantityOnHand ?? product.QuantityOnHand;
            if (tracked && quantity != product.QuantityOnHand)
                throw new ConflictException("Change DIRECT quantities through Inventory adjustments.");
            await SetProductAsync(product, request.Sku, request.Name, request.Description, request.UnitPrice, request.CostPrice,
                quantity, request.ReorderLevel, request.IsActive, request.Catalog, cancellationToken);
            if (tracked && product.StockTrackingMode != StockTrackingMode.DIRECT)
                await EnsureStockCanEndAsync(product, cancellationToken);
            else if (!tracked && product.StockTrackingMode == StockTrackingMode.DIRECT)
                AddOpening(product, employeeId, canManageStock);
            await products.SaveChangesAsync(cancellationToken);
            return ToResponse(product);
        }, cancellationToken);

    public Task DeleteAsync(long id, CancellationToken cancellationToken = default) =>
        catalog.WriteAsync(async () =>
        {
            var product = await RequireProductAsync(id, cancellationToken);
            if (product.StockTrackingMode == StockTrackingMode.DIRECT)
                await EnsureStockCanEndAsync(product, cancellationToken);
            product.DeletedAt = DateTime.UtcNow;
            await products.SaveChangesAsync(cancellationToken);
            return true;
        }, cancellationToken);

    private void AddOpening(Product product, long employeeId, bool canManageStock)
    {
        if (product.QuantityOnHand > 0 && !canManageStock)
            throw new ForbiddenException();
        var opening = StockMovement.Opening(product, employeeId);
        opening.Reason = "DIRECT stock tracking started";
        stock.Add(opening);
    }

    private async Task EnsureStockCanEndAsync(Product product, CancellationToken ct)
    {
        if (product.QuantityOnHand != 0 || await stock.HasReservedOrReturnableOrdersAsync(product.Id, ct) ||
            await stock.HasDraftPurchasesAsync(product.Id, ct))
            throw new ConflictException("Clear remaining stock, pending or returnable orders, and draft purchases first.");
    }

    private async Task SetProductAsync(Product product, string sku, string name, string? description, decimal price,
        decimal? cost, int quantity, int reorderLevel, bool active, ProductCatalogRequest? configuration, CancellationToken ct)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(sku) || sku.Length > 64)
            errors.Add("Product SKU must be between 1 and 64 characters.");
        if (string.IsNullOrWhiteSpace(name) || name.Length > 160)
            errors.Add("Product name must be between 1 and 160 characters.");
        if (description?.Length > 500)
            errors.Add("Product description must be 500 characters or fewer.");
        if (!CatalogRules.ValidMoney(price) || (cost is { } amount && !CatalogRules.ValidMoney(amount)))
            errors.Add("Selling and cost prices must be nonnegative and have at most two decimal places.");
        if (quantity < 0 || reorderLevel < 0)
            errors.Add("Stock and reorder level cannot be negative.");
        if (errors.Count != 0)
            throw new RequestValidationException(errors);

        sku = sku.Trim();
        if (await products.ExistsBySkuAsync(sku, product.Id, ct))
            throw new RequestValidationException(["Product SKU already exists."]);

        product.Sku = sku;
        product.Name = name.Trim();
        product.Description = CatalogRules.Optional(description);
        product.UnitPrice = price;
        product.CostPrice = cost ?? product.CostPrice;
        product.QuantityOnHand = quantity;
        product.ReorderLevel = reorderLevel;
        product.IsActive = active;
        if (configuration is not null)
            await SetCatalogAsync(product, configuration, ct);
    }

    private async Task SetCatalogAsync(Product product, ProductCatalogRequest options, CancellationToken ct)
    {
        var stock = CatalogRules.Parse<StockTrackingMode>(options.StockTrackingMode, "stock tracking mode");
        if (stock == StockTrackingMode.RECIPE)
            throw new RequestValidationException(["Choose NONE or DIRECT. Recipe stock tracking will be available with recipe inventory."]);
        if (!CatalogRules.ValidImageUrl(options.ImageUrl))
            throw new RequestValidationException(["Use an HTTPS image URL without embedded credentials or a bundled product image path."]);
        if (options.CategoryId is { } category && category != product.CategoryId &&
            (await catalog.CategoryAsync(category, ct)) is not { IsActive: true })
            throw new RequestValidationException(["Choose an active product category."]);
        if (options.StationId is { } station && station != product.StationId &&
            (await catalog.StationAsync(station, ct)) is not { IsActive: true })
            throw new RequestValidationException(["Choose an active preparation station."]);

        var existing = product.ModifierGroups.Where(x => x.DeletedAt == null).ToDictionary(x => x.ModifierGroupId);
        var newGroups = options.ModifierGroupIds.Except(existing.Keys).ToArray();
        if (options.ModifierGroupIds.Distinct().Count() != options.ModifierGroupIds.Length ||
            (newGroups.Length > 0 && await catalog.ActiveGroupCountAsync(newGroups, ct) != newGroups.Length))
            throw new RequestValidationException(["Choose distinct active modifier groups."]);

        product.CategoryId = options.CategoryId;
        product.StationId = options.StationId;
        product.NameKh = CatalogRules.Optional(options.NameKh);
        product.DescriptionKh = CatalogRules.Optional(options.DescriptionKh);
        product.ImageUrl = CatalogRules.Optional(options.ImageUrl);
        product.ProductType = CatalogRules.Parse<ProductKind>(options.ProductType, "product type");
        product.StockTrackingMode = stock;
        product.PreparationMinutes = options.PreparationMinutes;
        product.DisplayOrder = options.DisplayOrder;
        product.IsFeatured = options.IsFeatured;

        foreach (var removed in existing.Values.Where(x => !options.ModifierGroupIds.Contains(x.ModifierGroupId)))
            removed.DeletedAt = DateTime.UtcNow;

        for (var index = 0; index < options.ModifierGroupIds.Length; index++)
        {
            var groupId = options.ModifierGroupIds[index];
            if (existing.TryGetValue(groupId, out var link))
                link.DisplayOrder = index;
            else
                product.ModifierGroups.Add(new ProductModifierGroup { ModifierGroupId = groupId, DisplayOrder = index });
        }
    }

    private async Task<Product> RequireProductAsync(long id, CancellationToken ct) =>
        await products.GetActiveByIdAsync(id, ct) ?? throw new NotFoundException($"Product with ID '{id}' was not found.");

    private static ProductResponse ToResponse(Product x) => new(x.Id, x.FrontendGuid, x.Sku, x.Name, x.Description,
        x.UnitPrice, x.CostPrice, x.QuantityOnHand, x.ReorderLevel, x.IsActive, x.CreatedAt, x.UpdatedAt,
        new ProductCatalogResponse(x.CategoryId, x.StationId, x.NameKh, x.DescriptionKh, x.ImageUrl,
            x.ProductType.ToString(), x.StockTrackingMode.ToString(), x.PreparationMinutes, x.DisplayOrder, x.IsFeatured,
            x.ModifierGroups.Where(link => link.DeletedAt == null).OrderBy(link => link.DisplayOrder)
                .Select(link => link.ModifierGroupId).ToArray()));
}
