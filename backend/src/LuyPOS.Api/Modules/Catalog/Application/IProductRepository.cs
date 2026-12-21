using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Catalog.Application.Contracts;

namespace LuyPOS.Api.Modules.Catalog.Application;

public interface IProductRepository
{
    Task<IReadOnlyList<Product>> GetAllActiveAsync(CancellationToken cancellationToken = default);
    Task<CatalogPage<Product>> GetPageAsync(ProductListQuery query, CancellationToken ct);
    Task<Product?> GetActiveByIdAsync(long id, CancellationToken cancellationToken = default);
    Task<bool> ExistsBySkuAsync(string sku, long? excludingProductId = null, CancellationToken cancellationToken = default);
    Task AddAsync(Product product, CancellationToken cancellationToken = default);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
