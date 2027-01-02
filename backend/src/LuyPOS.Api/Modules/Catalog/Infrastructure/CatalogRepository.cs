using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Catalog.Application;
using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Shared.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Catalog.Infrastructure;

public sealed class CatalogRepository(LuyPosDbContext db) : ICatalogRepository
{
    public async Task<T> WriteAsync<T>(Func<Task<T>> operation, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        // Serialize catalog edits so that deleting a definition cannot race with attaching it.
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(241017, 2)", ct);
        if (!await db.Branches.AnyAsync(x => x.Id == db.ActiveBranchId && x.IsActive, ct))
            throw new ConflictException("This branch is unavailable.");
        var result = await operation();
        await transaction.CommitAsync(ct);
        return result;
    }

    public Task SaveAsync(CancellationToken ct) => db.SaveChangesAsync(ct);

    public Task<CatalogPage<ProductCategory>> CategoriesAsync(CatalogListQuery query, CancellationToken ct) =>
        ToPageAsync(Find(db.Set<ProductCategory>().AsNoTracking(), query), query, ct);

    public Task<CatalogPage<PreparationStation>> StationsAsync(CatalogListQuery query, CancellationToken ct) =>
        ToPageAsync(Find(db.Set<PreparationStation>().AsNoTracking(), query), query, ct);

    public Task<CatalogPage<ModifierGroup>> GroupsAsync(CatalogListQuery query, CancellationToken ct) =>
        ToPageAsync(Find(db.Set<ModifierGroup>().AsNoTracking(), query)
            .Include(x => x.Options.Where(option => option.DeletedAt == null)), query, ct);

    public Task<CatalogPage<ProductVariant>> VariantsAsync(long productId, CatalogListQuery query, CancellationToken ct) =>
        ToPageAsync(Find(db.Set<ProductVariant>().AsNoTracking().Where(x => x.ProductId == productId), query), query, ct);

    public Task<CatalogPage<VariantProduct>> VariantProductsAsync(CatalogListQuery query, CancellationToken ct) =>
        ToPageAsync(FilterProducts(db.Products.AsNoTracking(), query).OrderBy(x => x.DisplayOrder).ThenBy(x => x.Name)
            .ThenBy(x => x.Id).Select(x => new VariantProduct(x.Id, x.Sku, x.Name, x.NameKh)), query, ct);

    public Task<VariantProduct?> VariantProductAsync(long productId, CancellationToken ct) =>
        db.Products.AsNoTracking().Where(x => x.Id == productId && x.DeletedAt == null)
            .Select(x => new VariantProduct(x.Id, x.Sku, x.Name, x.NameKh)).SingleOrDefaultAsync(ct);

    public async Task<ProductOptions> ProductOptionsAsync(CancellationToken ct)
    {
        var categories = await ReferencesAsync(db.Set<ProductCategory>(), ct);
        var stations = await ReferencesAsync(db.Set<PreparationStation>(), ct);
        var groups = await ReferencesAsync(db.Set<ModifierGroup>(), ct);
        return new ProductOptions(categories, stations, groups);
    }

    public Task<ProductCategory?> CategoryAsync(long id, CancellationToken ct) =>
        Active<ProductCategory>().SingleOrDefaultAsync(x => x.Id == id, ct);

    public Task<PreparationStation?> StationAsync(long id, CancellationToken ct) =>
        Active<PreparationStation>().Include(x => x.Staff.Where(link => link.DeletedAt == null))
            .SingleOrDefaultAsync(x => x.Id == id, ct);

    public Task<ModifierGroup?> GroupAsync(long id, CancellationToken ct) =>
        Active<ModifierGroup>().Include(x => x.Options.Where(option => option.DeletedAt == null))
            .SingleOrDefaultAsync(x => x.Id == id, ct);

    public Task<ProductVariant?> VariantAsync(long productId, long id, CancellationToken ct) =>
        Active<ProductVariant>().SingleOrDefaultAsync(x => x.ProductId == productId && x.Id == id, ct);

    public Task<int> ActiveGroupCountAsync(long[] ids, CancellationToken ct) =>
        Active<ModifierGroup>().CountAsync(x => x.IsActive && ids.Contains(x.Id), ct);

    public Task<StationEmployee[]> StationEmployeesAsync(long[] assignedIds, CancellationToken ct) =>
        db.Users.AsNoTracking().Where(x => assignedIds.Contains(x.Id) ||
            (x.Enabled && db.EmployeeBranches.Any(branch => branch.UserId == x.Id && branch.BranchId == db.ActiveBranchId) &&
                x.UserRoles.Any(link => link.DeletedAt == null && link.Role.DeletedAt == null &&
                link.Role.Code != null && link.Role.Code != PermissionCatalog.Owner)))
            .OrderBy(x => x.Name).ThenBy(x => x.Id)
            .Select(x => new StationEmployee(x.Id, x.Name, x.Enabled &&
                db.EmployeeBranches.Any(branch => branch.UserId == x.Id && branch.BranchId == db.ActiveBranchId) &&
                x.UserRoles.Any(link => link.DeletedAt == null && link.Role.DeletedAt == null &&
                    link.Role.Code != null && link.Role.Code != PermissionCatalog.Owner),
                x.Translations.Where(t => t.DeletedAt == null && t.Language.Code == "km").Select(t => t.LastName + " " + t.FirstName).FirstOrDefault(),
                x.Translations.Where(t => t.DeletedAt == null && t.Language.Code == "en").Select(t => t.LastName + " " + t.FirstName).FirstOrDefault())).ToArrayAsync(ct);

    public Task<bool> CategoryNameExistsAsync(string name, long id, CancellationToken ct) =>
        Active<ProductCategory>().AnyAsync(x => x.NormalizedName == name && x.Id != id, ct);

    public Task<bool> StationCodeExistsAsync(string code, long id, CancellationToken ct) =>
        Active<PreparationStation>().AnyAsync(x => x.Code == code && x.Id != id, ct);

    public Task<bool> GroupNameExistsAsync(string name, long id, CancellationToken ct) =>
        Active<ModifierGroup>().AnyAsync(x => x.NormalizedName == name && x.Id != id, ct);

    public Task<bool> VariantSkuExistsAsync(long productId, string sku, long id, CancellationToken ct) =>
        Active<ProductVariant>().AnyAsync(x => x.ProductId == productId && x.Sku == sku && x.Id != id, ct);

    public Task<bool> CategoryInUseAsync(long id, CancellationToken ct) =>
        Active<Product>().AnyAsync(x => x.CategoryId == id, ct);

    public Task<bool> StationInUseAsync(long id, CancellationToken ct) =>
        Active<Product>().AnyAsync(x => x.StationId == id, ct);

    public Task<bool> GroupInUseAsync(long id, CancellationToken ct) =>
        Active<Product>().AnyAsync(x => x.ModifierGroups.Any(link => link.ModifierGroupId == id && link.DeletedAt == null), ct);

    public void Add(ProductCategory category) => db.Add(category);
    public void Add(PreparationStation station) => db.Add(station);
    public void Add(ModifierGroup group) => db.Add(group);
    public void Add(ProductVariant variant) => db.Add(variant);

    private IQueryable<T> Active<T>() where T : AuditableEntity => db.Set<T>().Where(x => x.DeletedAt == null);

    private static IOrderedQueryable<T> Find<T>(IQueryable<T> source, CatalogListQuery query) where T : LocalizedCatalogItem
    {
        var rows = source.Where(x => x.DeletedAt == null);
        if (CatalogRules.Optional(query.Search) is { } search)
        {
            var term = search.ToLowerInvariant();
            rows = rows.Where(x => x.Name.ToLower().Contains(term) || (x.NameKh != null && x.NameKh.Contains(term)));
        }

        if (query.Active is { } active)
            rows = rows.Where(x => x.IsActive == active);

        return rows.OrderBy(x => x.DisplayOrder).ThenBy(x => x.Name).ThenBy(x => x.Id);
    }

    internal static IQueryable<Product> FilterProducts(IQueryable<Product> query, CatalogListQuery filters)
    {
        query = query.Where(x => x.DeletedAt == null);
        if (CatalogRules.Optional(filters.Search) is { } search)
        {
            var term = search.ToLowerInvariant();
            query = query.Where(x => x.Name.ToLower().Contains(term) || x.Sku.ToLower().Contains(term) ||
                (x.NameKh != null && x.NameKh.Contains(term)));
        }

        if (filters.Active is { } active)
            query = query.Where(x => x.IsActive == active);

        return query;
    }

    internal static async Task<CatalogPage<T>> ToPageAsync<T>(IQueryable<T> source, CatalogListQuery query, CancellationToken ct)
    {
        var total = await source.CountAsync(ct);
        var items = await source.Skip((query.Page - 1) * query.PageSize).Take(query.PageSize).ToArrayAsync(ct);
        return new CatalogPage<T>(items, query.Page, query.PageSize, total);
    }

    private static Task<CatalogReference[]> ReferencesAsync<T>(IQueryable<T> source, CancellationToken ct)
        where T : LocalizedCatalogItem =>
        source.AsNoTracking().Where(x => x.DeletedAt == null && x.IsActive).OrderBy(x => x.DisplayOrder).ThenBy(x => x.Name)
            .Select(x => new CatalogReference(x.Id, x.Name, x.NameKh)).ToArrayAsync(ct);
}
