using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Identity.Infrastructure;

internal static class CapabilityCatalogSeeder
{
    public static async Task SeedAsync(LuyPosDbContext db, Language english, CancellationToken ct)
    {
        var permissions = await db.Permissions.ToDictionaryAsync(x => x.Slug, ct);
        var existing = await db.Menus.Where(x => x.Slug.StartsWith("access-catalog."))
            .Include(x => x.MenuPermissions.Where(link => link.DeletedAt == null))
            .ToDictionaryAsync(x => x.Slug, ct);

        foreach (var (prefix, module, area, page) in CapabilityTree.Pages.Select(pair =>
            (pair.Key, pair.Value.Module, pair.Value.Area, pair.Value.Page)))
        {
            var moduleNode = Node(null, "MODULE", module);
            var areaNode = Node(moduleNode, "SUBMODULE", area);
            var pageNode = Node(areaNode, "PAGE", page, WorkspaceRouteCatalog.ForPrefix(prefix));
            foreach (var slug in PermissionCatalog.All.Where(x => x.StartsWith(prefix + ".", StringComparison.Ordinal)).Order())
            {
                var action = slug[(prefix.Length + 1)..];
                if (action == "view")
                    Grant(pageNode, permissions[slug]);
                else
                    Grant(Node(pageNode, "PAGE_ACTION", action.Replace('.', ' ')), permissions[slug]);
            }
        }

        Node(Node(Node(null, "MODULE", "Finance"), "SUBMODULE", "Point of sale"), "PAGE", "Cashier POS", "/pos");

        await db.SaveChangesAsync(ct);

        Menu Node(Menu? parent, string kind, string label, string? route = null)
        {
            var slug = (parent?.Slug ?? "access-catalog") + "." + label.ToLowerInvariant().Replace(' ', '-');
            if (existing.TryGetValue(slug, out var node))
            {
                if (node.WorkspaceRoute is null && !node.CustomName && node.DeletedAt is null)
                    node.WorkspaceRoute = route;
                return node;
            }

            node = new Menu { Slug = slug, Kind = kind, Parent = parent, WorkspaceRoute = route, DeletedAt = parent?.DeletedAt,
                Translations = [new MenuTranslation { LanguageId = english.Id, Name = label }] };
            db.Menus.Add(node);
            existing.Add(slug, node);
            return node;
        }

        static void Grant(Menu menu, Permission permission)
        {
            if (menu.CustomName || menu.DeletedAt is not null) return;
            if (!menu.MenuPermissions.Any(x => x.PermissionId == permission.Id))
                menu.MenuPermissions.Add(new MenuPermission { PermissionId = permission.Id });
        }
    }
}
