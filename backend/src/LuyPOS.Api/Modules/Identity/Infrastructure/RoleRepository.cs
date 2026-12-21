using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Identity.Application;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Identity.Infrastructure;

public sealed class RoleRepository(LuyPosDbContext db) : IRoleRepository
{
    public Task<IEmployeeTransaction> LockAsync(CancellationToken ct) => EmployeeWriteLock.BeginAsync(db, false, ct);
    public Task<Role[]> ListAsync(CancellationToken ct) => WithDetails(db.Roles.AsNoTracking()).ToArrayAsync(ct);
    public Task<Role?> FindAsync(string code, CancellationToken ct) =>
        WithDetails(db.Roles).SingleOrDefaultAsync(x => x.Code == code, ct);

    public Task<bool> NameIsTakenAsync(string name, string? exceptCode, CancellationToken ct) =>
        db.RoleTranslations.AnyAsync(x => x.DeletedAt == null && x.Role.DeletedAt == null &&
           x.Role.Code != null && x.Role.Code != exceptCode && x.Language.Code == "en" && x.Name.ToLower() == name, ct);

    public Task<List<Permission>> PermissionsAsync(string[] codes, CancellationToken ct) =>
        db.Permissions.Where(x => x.DeletedAt == null && codes.Contains(x.Slug)).ToListAsync(ct);

    public async Task EnableAsync(string[] codes, long actor, CancellationToken ct)
    {
        var rows = await db.Permissions.Where(x => x.DeletedAt != null && codes.Contains(x.Slug)).ToArrayAsync(ct);
        foreach (var permission in rows)
        {
            permission.DeletedAt = null;
            db.AuditLogs.Add(AccessChangeAudit.Create(actor, "permission.enable", "permission_id", permission.Id));
        }
        await db.SaveChangesAsync(ct);
    }

    public void Add(Role role) => db.Roles.Add(role);

    public void Audit(long actor, string action, Role role) =>
        db.AuditLogs.Add(AccessChangeAudit.Create(actor, action, "role_id", role.Id));

    public async Task SaveAsync(CancellationToken ct)
    {
        var translations = db.ChangeTracker.Entries<RoleTranslation>()
            .Where(x => x.State == EntityState.Added && x.Entity.LanguageId == 0).ToArray();
        if (translations.Length > 0)
        {
            var englishId = await db.Languages.Where(x => x.Code == "en").Select(x => x.Id).SingleAsync(ct);
            foreach (var entry in translations)
                entry.Entity.LanguageId = englishId;
        }

        await db.SaveChangesAsync(ct);
    }

    public async Task<CapabilityNode[]> CatalogAsync(CancellationToken ct)
    {
        var menus = await db.Menus.AsNoTracking().Where(x => x.Kind != null && x.DeletedAt == null)
            .Include(x => x.Translations.Where(t => t.Language.Code == "en" && t.DeletedAt == null))
            .Include(x => x.MenuPermissions.Where(p => p.DeletedAt == null))
                .ThenInclude(p => p.Permission)
            .OrderBy(x => x.Id).ToArrayAsync(ct);
        var children = menus.ToLookup(x => x.ParentId);
        return children[null].Select(CreateNode).ToArray();

        CapabilityNode CreateNode(Menu item)
        {
            var permission = item.MenuPermissions.SingleOrDefault()?.Permission;
            var enabled = permission?.DeletedAt == null;
            return new CapabilityNode(item.Translations.SingleOrDefault()?.Name ?? item.Slug, item.Kind!,
                permission?.Slug, enabled && CapabilityTree.IsAssignable(permission?.Slug),
                children[item.Id].Select(CreateNode).ToArray(), enabled,
                !enabled && permission is not null && CapabilityTree.IsPurchasingCapability(permission.Slug));
        }
    }

    private static IQueryable<Role> WithDetails(IQueryable<Role> source) => source
        .Where(x => x.Code != null && x.DeletedAt == null)
        .Include(x => x.Translations.Where(t => t.DeletedAt == null && t.Language.Code == "en"))
        .Include(x => x.RolePermissions.Where(p => p.DeletedAt == null)).ThenInclude(x => x.Permission);
}
