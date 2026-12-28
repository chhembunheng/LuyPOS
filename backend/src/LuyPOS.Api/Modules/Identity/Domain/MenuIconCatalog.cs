namespace LuyPOS.Api.Modules.Identity.Domain;

public static class MenuIconCatalog
{
    private static readonly HashSet<string> Icons = new(StringComparer.Ordinal)
    {
        "layout-dashboard", "layout-grid", "folder", "file-text", "shield-check", "users", "settings", "list-tree",
        "utensils", "chef-hat", "martini", "grid", "clipboard-list", "wallet", "receipt", "package", "warehouse",
        "tags", "boxes", "sliders", "truck", "shopping-cart", "chart", "plus", "pencil", "trash", "eye", "check", "zap",
        "download", "printer", "lock", "refresh", "search"
    };

    public static bool IsValid(string? icon) => icon is null || Icons.Contains(icon);
}
