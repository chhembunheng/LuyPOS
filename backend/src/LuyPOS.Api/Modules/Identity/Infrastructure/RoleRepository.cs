using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Identity.Application;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using LuyPOS.Api.Shared.Domain;
using LuyPOS.Api.Shared.Application;

namespace LuyPOS.Api.Modules.Identity.Infrastructure;

public sealed class RoleRepository(LuyPosDbContext db) : IRoleRepository
{
    public Task<IEmployeeTransaction> LockAsync(CancellationToken ct) => EmployeeWriteLock.BeginAsync(db, false, ct);
    public Task<Role[]> ListAsync(CancellationToken ct) => WithDetails(db.Roles.AsNoTracking()).ToArrayAsync(ct);
    public Task<Role?> FindAsync(string code, CancellationToken ct) =>
        WithDetails(db.Roles).SingleOrDefaultAsync(x => x.Code == code, ct);

    public Task<Dictionary<long, int>> AssignmentCountsAsync(CancellationToken ct) =>
        db.UserRoles.Where(link => link.DeletedAt == null && link.Role.DeletedAt == null)
            .GroupBy(link => link.RoleId)
            .Select(group => new { RoleId = group.Key, Count = group.Select(link => link.UserId).Distinct().Count() })
            .ToDictionaryAsync(x => x.RoleId, x => x.Count, ct);

    public Task<int> AssignmentCountAsync(long roleId, CancellationToken ct) =>
        db.UserRoles.Where(link => link.RoleId == roleId && link.DeletedAt == null)
            .Select(link => link.UserId).Distinct().CountAsync(ct);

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

    public async Task ReorderAsync(long[] ids, long actor, CancellationToken ct, MenuIconChange[]? icons = null)
    {
        var menus = await db.Menus.Where(x => x.Kind != null && x.DeletedAt == null).ToArrayAsync(ct);
        if (ids.Length != menus.Length || !ids.ToHashSet().SetEquals(menus.Select(x => x.Id)))
            throw new RequestValidationException(["The menu catalog has changed. Reload it and try again."]);
        if (icons is not null && icons.Any(icon => !ids.Contains(icon.Id)))
            throw new RequestValidationException(["One or more menu icons refer to unavailable items."]);
        var positions = ids.Select((id, index) => (id, index)).ToDictionary(x => x.id, x => x.index);
        var iconChanges = icons?.ToDictionary(icon => icon.Id);
        foreach (var menu in menus)
        {
            menu.SortOrder = positions[menu.Id] + 1;
            if (iconChanges is not null && iconChanges.TryGetValue(menu.Id, out var change) && menu.Icon != change.Icon)
            {
                menu.Icon = change.Icon;
                db.AuditLogs.Add(AccessChangeAudit.Create(actor, "menu.icon.update", "menu_id", menu.Id));
            }
        }
        db.AuditLogs.Add(AccessChangeAudit.Create(actor, "menu.reorder", "menu_id", ids[0]));
        await db.SaveChangesAsync(ct);
    }

    public async Task<long> SaveMenuNodeAsync(long? id, MenuNodeRequest request, long actor, CancellationToken ct)
    {
        var menus = await db.Menus.Where(menu => menu.Kind != null && menu.DeletedAt == null)
            .Include(menu => menu.Translations.Where(t => t.Language.Code == "en" && t.DeletedAt == null))
            .Include(menu => menu.MenuPermissions.Where(p => p.DeletedAt == null)).ThenInclude(p => p.Permission)
            .ToArrayAsync(ct);
        var menu = id.HasValue ? menus.SingleOrDefault(menu => menu.Id == id) ?? throw new NotFoundException("Menu item was not found.")
            : new Menu { Slug = $"custom-menu.{Guid.NewGuid():N}", Kind = request.Kind };
        var parent = menus.SingleOrDefault(menu => menu.Id == request.ParentId);
        var parentKind = WorkspaceRouteCatalog.ParentKind(request.Kind);
        var validParent = request.Kind == "PAGE" ? parent?.Kind is "MODULE" or "SUBMODULE" :
            parentKind is null ? request.ParentId is null : parent?.Kind == parentKind;
        if (menu.Kind != request.Kind || !validParent)
            throw new RequestValidationException(["Choose a parent of the correct menu level."]);
        if (menus.Any(item => item.Id != menu.Id && item.ParentId == request.ParentId &&
            item.Translations.Any(t => string.Equals(t.Name, request.Name, StringComparison.OrdinalIgnoreCase))))
            throw new ConflictException("An item with that name already exists under this parent.");
        if (WorkspaceRouteCatalog.IsProtected(menu.WorkspaceRoute) && menu.WorkspaceRoute != request.Route)
            throw new ConflictException("This system page must keep its linked destination.");
        if (request.Route is not null && menus.Any(item => item.Id != menu.Id && item.WorkspaceRoute == request.Route))
            throw new ConflictException("That page is already linked. Edit or move the existing page instead.");
        var currentPermission = menu.MenuPermissions.SingleOrDefault()?.Permission.Slug;
        if (currentPermission == "menu.update" && menu.Slug.StartsWith("access-catalog.", StringComparison.Ordinal) && request.Permission != currentPermission)
            throw new ConflictException("The Menu Management action must keep its permission.");

        var existing = id.HasValue;
        var routeChanged = !existing || menu.WorkspaceRoute != request.Route;
        if (menu.ParentId != request.ParentId) menu.SortOrder = 0;
        menu.ParentId = request.ParentId;
        menu.WorkspaceRoute = request.Route;
        menu.CustomName = true;
        var english = await db.Languages.Where(language => language.Code == "en").Select(language => language.Id).SingleAsync(ct);
        if (menu.Translations.SingleOrDefault() is { } translation)
            translation.Name = request.Name;
        else
            menu.Translations.Add(new MenuTranslation { LanguageId = english, Name = request.Name });

        if (request.Kind == "PAGE_ACTION" || request.Kind == "PAGE" && routeChanged)
        {
            var code = request.Kind == "PAGE_ACTION" ? request.Permission : request.Route is not null ? WorkspaceRouteCatalog.Routes[request.Route] : null;
            if (currentPermission != code)
            {
                foreach (var link in menu.MenuPermissions.Where(link => link.DeletedAt == null))
                    link.DeletedAt = DateTime.UtcNow;
                if (code is not null)
                {
                    var permission = await db.Permissions.SingleOrDefaultAsync(permission => permission.Slug == code, ct)
                        ?? throw new RequestValidationException(["Choose a registered permission."]);
                    menu.MenuPermissions.Add(new MenuPermission { PermissionId = permission.Id });
                }
            }
        }
        if (!existing) db.Menus.Add(menu);
        await db.SaveChangesAsync(ct);
        db.AuditLogs.Add(AccessChangeAudit.Create(actor, existing ? "menu.update" : "menu.create", "menu_id", menu.Id));
        await db.SaveChangesAsync(ct);
        return menu.Id;
    }

    public async Task DeleteMenuNodeAsync(long id, long actor, CancellationToken ct)
    {
        var menus = await db.Menus.Where(menu => menu.Kind != null && menu.DeletedAt == null)
            .Include(menu => menu.MenuPermissions.Where(link => link.DeletedAt == null)).ThenInclude(link => link.Permission)
            .ToArrayAsync(ct);
        var root = menus.SingleOrDefault(menu => menu.Id == id) ?? throw new NotFoundException("Menu item was not found.");
        var descendants = menus.ToLookup(menu => menu.ParentId);
        var removed = Subtree(root).ToArray();
        if (removed.Any(menu => WorkspaceRouteCatalog.IsProtected(menu.WorkspaceRoute) ||
            menu.Slug.StartsWith("access-catalog.", StringComparison.Ordinal) && menu.MenuPermissions.Any(link => link.Permission.Slug == "menu.update")))
            throw new ConflictException("Move protected system pages outside this menu before deleting it.");
        var now = DateTime.UtcNow;
        foreach (var menu in removed) menu.DeletedAt = now;
        db.AuditLogs.Add(AccessChangeAudit.Create(actor, "menu.delete", "menu_id", id));
        await db.SaveChangesAsync(ct);

        IEnumerable<Menu> Subtree(Menu menu) => new[] { menu }.Concat(descendants[menu.Id].SelectMany(Subtree));
    }

    public async Task<CapabilityNode[]> CatalogAsync(CancellationToken ct)
    {
        var menus = await db.Menus.AsNoTracking().Where(x => x.Kind != null && x.DeletedAt == null)
            .Include(x => x.Translations.Where(t => t.Language.Code == "en" && t.DeletedAt == null))
            .Include(x => x.MenuPermissions.Where(p => p.DeletedAt == null))
                .ThenInclude(p => p.Permission)
            .OrderBy(x => x.SortOrder == 0 ? int.MaxValue : x.SortOrder).ThenBy(x => x.Id).ToArrayAsync(ct);
        var children = menus.ToLookup(x => x.ParentId);
        return children[null].Select(CreateNode).ToArray();

        CapabilityNode CreateNode(Menu item)
        {
            var permission = item.MenuPermissions.SingleOrDefault()?.Permission;
            var enabled = permission?.DeletedAt == null;
            return new CapabilityNode(item.Translations.SingleOrDefault()?.Name ?? item.Slug, item.Kind!,
                permission?.Slug, enabled && CapabilityTree.IsAssignable(permission?.Slug),
                children[item.Id].Select(CreateNode).ToArray(), enabled,
                !enabled && permission is not null && CapabilityTree.RequiresActivation(permission.Slug), item.Id, item.Icon, item.WorkspaceRoute, item.CustomName, item.Slug);
        }
    }

    private static IQueryable<Role> WithDetails(IQueryable<Role> source) => source
        .Where(x => x.Code != null && x.DeletedAt == null)
        .Include(x => x.Translations.Where(t => t.DeletedAt == null && (t.Language.Code == "en" || t.Language.Code == "km"))).ThenInclude(t => t.Language)
        .Include(x => x.RolePermissions.Where(p => p.DeletedAt == null)).ThenInclude(x => x.Permission);
}
