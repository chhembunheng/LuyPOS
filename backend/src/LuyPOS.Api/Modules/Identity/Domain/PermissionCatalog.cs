namespace LuyPOS.Api.Modules.Identity.Domain;

public static class PermissionCatalog
{
    public const string ManualKhqr = "payment.khqr";
    public const string Owner = "OWNER";
    public const string Staff = "STAFF";
    public const string Claim = "permission";
    public const string ManageRoles = "role.manage";
    public static IReadOnlySet<string> All { get; } = new HashSet<string>(StringComparer.Ordinal)
    {
        "dashboard.view", "staff.view", "staff.create", "staff.update", "staff.deactivate",
        "branch.view", "branch.create", "branch.update", "branch.assign",
        "category.view", "category.create", "category.update", "category.delete",
        "product.view", "product.create", "product.update", "product.delete", "product.cost.view",
        "modifier.view", "modifier.create", "modifier.update", "modifier.delete",
        "variant.view", "variant.create", "variant.update", "variant.delete",
        "station.view", "station.create", "station.update", "station.delete", "station.assign",
        "area.view", "area.create", "area.update", "area.delete",
        "table.view", "table.manage", "table.open", "table.close", "table.transfer", "table.merge",
        "table.qr.view", "table.qr.rotate", "table.pin", "table.bill", "table.clean",
        "order.view", "order.create", "order.confirm", "order.reject", "order.cancel", "order.update", "order.serve",
        "kitchen.view", "kitchen.prepare", "kitchen.ready", "bar.view", "bar.prepare", "bar.ready",
        "service.view", "service.acknowledge", "service.complete", "service.cancel",
        "payment.view", "payment.create", ManualKhqr, "payment.refund", "discount.apply",
        "inventory.view", "inventory.manage",
        "supplier.view", "supplier.create", "supplier.update", "supplier.archive",
        "purchase.view", "purchase.create", "purchase.update", "purchase.receive", "purchase.cancel",
        "expense.view", "expense.manage", "shift.view", "shift.open", "shift.cash", "shift.close", "shift.all", "report.view", "report.export",
        "report.revenue", "report.profit", "setting.manage", "audit.view", ManageRoles, "menu.view", "menu.update"
    };
    public static IReadOnlyDictionary<string, string[]> Presets { get; } = new Dictionary<string, string[]>
    {
        ["Cashier"] = ["dashboard.view", "product.view", "table.view", "table.open", "table.close", "table.bill", "table.pin", "table.qr.view", "table.clean", "order.view", "order.create", "order.update", "order.confirm", "order.serve", "payment.view", "payment.create", ManualKhqr,
            "shift.view", "shift.open", "shift.cash", "shift.close"],
        ["Waiter"] = ["dashboard.view", "product.view", "table.view", "table.open", "table.transfer", "table.pin", "table.qr.view", "table.clean", "order.view", "order.create", "order.confirm", "order.serve", "service.view", "service.acknowledge", "service.complete"],
        ["Kitchen"] = ["kitchen.view", "kitchen.prepare", "kitchen.ready"],
        ["Bartender"] = ["bar.view", "bar.prepare", "bar.ready"],
        ["Inventory Staff"] = ["dashboard.view", "product.view", "inventory.view", "inventory.manage",
            "supplier.view", "supplier.create", "supplier.update", "purchase.view", "purchase.create", "purchase.update", "purchase.receive"],
        ["Manager"] = ["dashboard.view", "staff.view", "category.view", "product.view", "table.view", "table.open", "table.close", "table.transfer", "table.merge", "table.qr.view", "order.view", "order.confirm", "order.reject", "order.cancel", "order.serve", "payment.view", "discount.apply", "inventory.view", "report.view", "station.view", "station.assign", "kitchen.view", "bar.view"]
    };

    public static string? RoleOf(IEnumerable<string?> roles)
    {
        var codes = roles.ToHashSet(StringComparer.Ordinal);
        if (codes.Contains(Owner))
            return Owner;
        return codes.OfType<string>().Where(IsCustomRole).Order().FirstOrDefault() ??
            (codes.Contains(Staff) ? Staff : null);
    }

    public static bool IsCustomRole(string? code) => code?.StartsWith("CUSTOM_", StringComparison.Ordinal) == true;

    public static bool IsProtectedRole(string? code, string? name) =>
        IsProtectedRoleName(code) || IsProtectedRoleName(name);

    private static bool IsProtectedRoleName(string? value) =>
        value?.Trim().ToUpperInvariant() is "OWNER" or "ADMIN" or "ADMINISTRATOR";
}
