namespace LuyPOS.Api.Modules.Identity.Domain;

public static class WorkspaceRouteCatalog
{
    public static IReadOnlyDictionary<string, string> Routes { get; } = new Dictionary<string, string>(StringComparer.Ordinal)
    {
        ["/dashboard"] = "dashboard.view", ["/employees"] = "staff.view", ["/roles"] = "role.manage",
        ["/menu-management"] = "menu.view", ["/settings"] = "setting.manage", ["/branches"] = "branch.view",
        ["/categories"] = "category.view", ["/products"] = "product.view", ["/modifiers"] = "modifier.view",
        ["/variants"] = "variant.view", ["/stations"] = "station.view", ["/dining-areas"] = "area.view",
        ["/tables"] = "table.view", ["/orders"] = "order.view", ["/pos"] = "table.view", ["/invoices"] = "payment.view",
        ["/inventory"] = "inventory.view", ["/suppliers"] = "supplier.view", ["/purchases"] = "purchase.view",
        ["/expenses"] = "expense.view", ["/shifts"] = "shift.view", ["/reports"] = "report.view",
        ["/kitchen"] = "kitchen.view", ["/bar"] = "bar.view", ["/waiter"] = "service.view"
    };

    public static string? ForPrefix(string prefix) => Routes.FirstOrDefault(pair => pair.Key != "/pos" &&
        pair.Value.Split('.')[0] == prefix).Key;

    public static bool IsProtected(string? route) => route is "/dashboard" or "/menu-management" or "/roles";

    public static string? ParentKind(string? kind) => kind switch
    {
        "SUBMODULE" => "MODULE", "PAGE" => "SUBMODULE", "PAGE_ACTION" => "PAGE", _ => null
    };
}
