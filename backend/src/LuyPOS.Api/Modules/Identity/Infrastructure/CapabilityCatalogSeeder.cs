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
            .Include(x => x.Translations.Where(translation => translation.LanguageId == english.Id && translation.DeletedAt == null))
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

        if (!existing.Keys.Any(slug => slug.StartsWith("access-catalog.sidebar-", StringComparison.Ordinal)))
        {
            SimplifySidebar();
            await db.SaveChangesAsync(ct);
        }

        void SimplifySidebar()
        {
            var groups = new (string Name, string Icon, (string Route, string Name)[] Pages)[]
            {
                ("Home", "layout-dashboard", [("/dashboard", "Home")]),
                ("Sales", "receipt", [("/pos", "POS"), ("/orders", "Orders"), ("/invoices", "Invoices"), ("access-catalog.finance.point-of-sale.discounts", "Discounts")]),
                ("Restaurant", "utensils", [("/waiter", "Waiter"), ("/kitchen", "Kitchen"), ("/bar", "Bar")]),
                ("Food & Drinks", "layout-grid", [("/products", "Products"), ("/categories", "Categories"), ("/variants", "Sizes & Options"), ("/modifiers", "Add-ons")]),
                ("Stock", "warehouse", [("/inventory", "Stock")]),
                ("Buying", "shopping-cart", [("/suppliers", "Suppliers"), ("/purchases", "Purchases")]),
                ("Money", "wallet", [("/expenses", "Expenses"), ("/shifts", "Cashier Shifts")]),
                ("Reports", "chart", [("/reports", "Reports")]),
                ("Tables", "grid", [("/dining-areas", "Dining Areas"), ("/tables", "Tables")]),
                ("Staff", "users", [("/employees", "Employees"), ("/roles", "Roles & Permissions")]),
                ("Settings", "settings", [("/settings", "Restaurant"), ("/branches", "Branches"), ("/stations", "Kitchen Stations"), ("/menu-management", "Manage Menus"), ("access-catalog.management.compliance.audit-logs", "Audit logs")]),
            };
            var byId = existing.Values.ToDictionary(menu => menu.Id);
            var order = 0;
            foreach (var (name, icon, pages) in groups)
            {
                var slug = "access-catalog.sidebar-" + name.ToLowerInvariant().Replace(" & ", "-").Replace(' ', '-');
                var group = new Menu { Slug = slug, Kind = "MODULE", Icon = icon, SortOrder = ++order,
                    Translations = [new MenuTranslation { LanguageId = english.Id, Name = name }] };
                db.Menus.Add(group);
                var pageOrder = 0;
                foreach (var (route, label) in pages)
                {
                    var page = existing.Values.FirstOrDefault(menu => menu.Kind == "PAGE" && (menu.WorkspaceRoute == route || menu.Slug == route));
                    if (page is null || page.DeletedAt is not null || page.ParentId is not long parentId || !byId.TryGetValue(parentId, out var parent) ||
                        parent.CustomName || !page.Slug.StartsWith(parent.Slug + ".", StringComparison.Ordinal) ||
                        parent.ParentId is not long moduleId || !byId.TryGetValue(moduleId, out var module) || module.CustomName ||
                        !parent.Slug.StartsWith(module.Slug + ".", StringComparison.Ordinal)) continue;

                    page.Parent = group;
                    page.SortOrder = ++pageOrder;
                    if (!page.CustomName && page.Translations.SingleOrDefault() is { } translation) translation.Name = label;
                }
            }

            // Keep customized groups and permission records. Retire only empty legacy containers.
            db.ChangeTracker.DetectChanges();
            foreach (var kind in new[] { "SUBMODULE", "MODULE" })
                foreach (var menu in existing.Values.Where(menu => menu.Kind == kind && !menu.CustomName && menu.DeletedAt is null))
                    if (!existing.Values.Any(child => child.ParentId == menu.Id && child.DeletedAt is null))
                        menu.DeletedAt = DateTime.UtcNow;
        }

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
