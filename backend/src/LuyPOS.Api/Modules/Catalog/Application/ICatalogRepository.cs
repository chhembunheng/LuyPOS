using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using LuyPOS.Api.Modules.Catalog.Domain;

namespace LuyPOS.Api.Modules.Catalog.Application;

public interface ICatalogRepository
{
    Task<T> WriteAsync<T>(Func<Task<T>> operation, CancellationToken ct);
    Task SaveAsync(CancellationToken ct);

    Task<CatalogPage<ProductCategory>> CategoriesAsync(CatalogListQuery query, CancellationToken ct);
    Task<CatalogPage<PreparationStation>> StationsAsync(CatalogListQuery query, CancellationToken ct);
    Task<CatalogPage<ModifierGroup>> GroupsAsync(CatalogListQuery query, CancellationToken ct);
    Task<CatalogPage<ProductVariant>> VariantsAsync(long productId, CatalogListQuery query, CancellationToken ct);
    Task<CatalogPage<VariantProduct>> VariantProductsAsync(CatalogListQuery query, CancellationToken ct);
    Task<VariantProduct?> VariantProductAsync(long productId, CancellationToken ct);
    Task<ProductOptions> ProductOptionsAsync(CancellationToken ct);

    Task<ProductCategory?> CategoryAsync(long id, CancellationToken ct);
    Task<PreparationStation?> StationAsync(long id, CancellationToken ct);
    Task<ModifierGroup?> GroupAsync(long id, CancellationToken ct);
    Task<ProductVariant?> VariantAsync(long productId, long id, CancellationToken ct);
    Task<int> ActiveGroupCountAsync(long[] ids, CancellationToken ct);
    Task<StationEmployee[]> StationEmployeesAsync(long[] assignedIds, CancellationToken ct);
    Task<bool> CategoryNameExistsAsync(string name, long id, CancellationToken ct);
    Task<bool> StationCodeExistsAsync(string code, long id, CancellationToken ct);
    Task<bool> GroupNameExistsAsync(string name, long id, CancellationToken ct);
    Task<bool> VariantSkuExistsAsync(long productId, string sku, long id, CancellationToken ct);
    Task<bool> CategoryInUseAsync(long id, CancellationToken ct);
    Task<bool> StationInUseAsync(long id, CancellationToken ct);
    Task<bool> GroupInUseAsync(long id, CancellationToken ct);

    void Add(ProductCategory category);
    void Add(PreparationStation station);
    void Add(ModifierGroup group);
    void Add(ProductVariant variant);
}
