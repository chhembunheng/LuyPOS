namespace LuyPOS.Api.Modules.Identity.Domain;

public static class CapabilityTree
{
    public static IReadOnlyDictionary<string, (string Module, string Area, string Page)> Pages { get; } =
        new Dictionary<string, (string, string, string)>
        {
            ["dashboard"] = ("Management", "Overview", "Dashboard"),
            ["staff"] = ("Management", "Employees and access", "Employees"),
            ["role"] = ("Management", "Employees and access", "Roles"),
            ["menu"] = ("Management", "Configuration", "Menu Management"),
            ["setting"] = ("Management", "Configuration", "Restaurant settings"),
            ["branch"] = ("Management", "Configuration", "Branches"),
            ["audit"] = ("Management", "Compliance", "Audit logs"),
            ["category"] = ("Catalog", "Menu setup", "Categories"),
            ["product"] = ("Catalog", "Menu setup", "Products"),
            ["modifier"] = ("Catalog", "Menu setup", "Modifiers"),
            ["variant"] = ("Catalog", "Menu setup", "Variants"),
            ["station"] = ("Catalog", "Preparation", "Preparation stations"),
            ["table"] = ("Service", "Dining room", "Tables"),
            ["service"] = ("Service", "Dining room", "Waiter requests"),
            ["area"] = ("Service", "Dining room", "Dining areas"),
            ["order"] = ("Service", "Dining room", "Orders"),
            ["kitchen"] = ("Service", "Preparation stations", "Kitchen"),
            ["bar"] = ("Service", "Preparation stations", "Bar"),
            ["payment"] = ("Finance", "Point of sale", "Payments"),
            ["discount"] = ("Finance", "Point of sale", "Discounts"),
            ["expense"] = ("Finance", "Operating expenses", "Expenses"),
            ["shift"] = ("Finance", "Point of sale", "Cashier shifts"),
            ["report"] = ("Finance", "Reporting", "Reports"),
            ["inventory"] = ("Stock", "Inventory control", "Inventory"),
            ["supplier"] = ("Stock", "Purchasing", "Suppliers"),
            ["purchase"] = ("Stock", "Purchasing", "Purchases")
        };

    public static bool IsAssignable(string? permission) =>
        permission is not null && PermissionCatalog.All.Contains(permission) &&
        permission is not ("staff.create" or PermissionCatalog.ManageRoles) &&
        !permission.StartsWith("menu.", StringComparison.Ordinal) && !permission.StartsWith("branch.", StringComparison.Ordinal);

    public static bool RequiresActivation(string permission) =>
        PermissionCatalog.All.Contains(permission) && (permission.StartsWith("supplier.", StringComparison.Ordinal) ||
            permission.StartsWith("purchase.", StringComparison.Ordinal) || permission.StartsWith("shift.", StringComparison.Ordinal) ||
            permission == "report.export" || permission.StartsWith("menu.", StringComparison.Ordinal) || permission.StartsWith("branch.", StringComparison.Ordinal));
}
