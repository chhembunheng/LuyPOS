using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Catalog.Application;
using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using LuyPOS.Api.Modules.Catalog.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Catalog.Infrastructure;

public sealed class ProductRepository(LuyPosDbContext dbContext) : IProductRepository
{
    public async Task<IReadOnlyList<Product>> GetAllActiveAsync(CancellationToken cancellationToken = default)
    {
        return await WithGroups(dbContext.Products)
            .AsNoTracking()
            .Where(product => product.DeletedAt == null)
            .OrderBy(product => product.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<Product?> GetActiveByIdAsync(long id, CancellationToken cancellationToken = default)
    {
        return await WithGroups(dbContext.Products)
            .FirstOrDefaultAsync(product => product.Id == id && product.DeletedAt == null, cancellationToken);
    }

    public Task<CatalogPage<Product>> GetPageAsync(ProductListQuery query, CancellationToken ct)
    {
        var products = CatalogRepository.FilterProducts(dbContext.Products.AsNoTracking(), query);
        if (query.CategoryId is { } categoryId)
            products = products.Where(x => x.CategoryId == categoryId);
        if (query.StationId is { } stationId)
            products = products.Where(x => x.StationId == stationId);
        return CatalogRepository.ToPageAsync(WithGroups(products).OrderBy(x => x.DisplayOrder).ThenBy(x => x.Name)
            .ThenBy(x => x.Id), query, ct);
    }

    public async Task<bool> ExistsBySkuAsync(
        string sku,
        long? excludingProductId = null,
        CancellationToken cancellationToken = default)
    {
        return await dbContext.Products.AnyAsync(
            product => product.Sku == sku
                && product.DeletedAt == null
                && (!excludingProductId.HasValue || product.Id != excludingProductId.Value),
            cancellationToken);
    }

    public async Task AddAsync(Product product, CancellationToken cancellationToken = default)
    {
        await dbContext.Products.AddAsync(product, cancellationToken);
    }

    public async Task SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static IQueryable<Product> WithGroups(IQueryable<Product> products) =>
        products.Include(x => x.ModifierGroups.Where(link => link.DeletedAt == null));
}
