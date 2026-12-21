using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Catalog.Application;

public sealed class VariantService(ICatalogRepository repository)
{
    public Task<CatalogPage<VariantProduct>> ProductsAsync(CatalogListQuery query, CancellationToken ct) =>
        repository.VariantProductsAsync(query, ct);

    public async Task<VariantProduct> ProductAsync(long id, CancellationToken ct) =>
        await repository.VariantProductAsync(id, ct) ?? throw new NotFoundException("Product was not found.");

    public async Task<CatalogPage<VariantResponse>> ListAsync(long productId, CatalogListQuery query, CancellationToken ct)
    {
        await ProductAsync(productId, ct);
        return CatalogDefinitionService.Map(await repository.VariantsAsync(productId, query, ct), ToResponse);
    }

    public async Task<VariantResponse> GetAsync(long productId, long id, CancellationToken ct)
    {
        await ProductAsync(productId, ct);
        return ToResponse(await RequireVariantAsync(productId, id, ct));
    }

    public Task<VariantResponse> SaveAsync(long productId, long? id, VariantRequest request, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            await ProductAsync(productId, ct);
            if (!CatalogRules.ValidMoney(request.UnitPrice))
                throw new RequestValidationException(["Use a nonnegative selling price with at most two decimal places."]);

            var variant = id.HasValue ? await RequireVariantAsync(productId, id.Value, ct) : new ProductVariant { ProductId = productId };
            var sku = request.Sku.ToUpperInvariant();
            if (await repository.VariantSkuExistsAsync(productId, sku, variant.Id, ct))
                throw new ConflictException("A variant SKU can only be used once per product.");

            CatalogDefinitionService.SetLocalized(variant, request.Name, request.NameKh, request.DisplayOrder, request.IsActive);
            variant.Sku = sku;
            variant.UnitPrice = request.UnitPrice;
            if (!id.HasValue)
                repository.Add(variant);

            await repository.SaveAsync(ct);
            return ToResponse(variant);
        }, ct);

    public Task RemoveAsync(long productId, long id, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            await ProductAsync(productId, ct);
            var variant = await RequireVariantAsync(productId, id, ct);
            variant.DeletedAt = DateTime.UtcNow;
            await repository.SaveAsync(ct);
            return true;
        }, ct);

    private async Task<ProductVariant> RequireVariantAsync(long productId, long id, CancellationToken ct) =>
        await repository.VariantAsync(productId, id, ct) ?? throw new NotFoundException("Variant was not found for that product.");

    private static VariantResponse ToResponse(ProductVariant x) =>
        new(x.Id, x.ProductId, x.Name, x.NameKh, x.Sku, x.UnitPrice, x.DisplayOrder, x.IsActive);
}
