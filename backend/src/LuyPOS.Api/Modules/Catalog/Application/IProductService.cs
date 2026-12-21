using LuyPOS.Api.Modules.Catalog.Application.Contracts;

namespace LuyPOS.Api.Modules.Catalog.Application;

public interface IProductService
{
    Task<IReadOnlyList<ProductResponse>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<CatalogPage<ProductResponse>> GetPageAsync(ProductListQuery query, CancellationToken ct);
    Task<ProductOptions> GetOptionsAsync(CancellationToken ct);
    Task<ProductResponse> GetByIdAsync(long id, CancellationToken cancellationToken = default);
    Task<ProductResponse> CreateAsync(CreateProductRequest request, long employeeId, bool canManageStock, CancellationToken cancellationToken = default);
    Task<ProductResponse> UpdateAsync(long id, UpdateProductRequest request, long employeeId, bool canManageStock, CancellationToken cancellationToken = default);
    Task DeleteAsync(long id, CancellationToken cancellationToken = default);
}
