using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Catalog.Domain;

public abstract class LocalizedCatalogItem : AuditableEntity
{
    public string Name { get; set; } = "";
    public string? NameKh { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class ProductCategory : LocalizedCatalogItem
{
    public string NormalizedName { get; set; } = "";
    public string? Description { get; set; }
}

public enum StationKind { KITCHEN, BAR, DESSERT, CUSTOM }

public sealed class PreparationStation : LocalizedCatalogItem
{
    public string Code { get; set; } = "";
    public StationKind Kind { get; set; }
    public ICollection<StaffStation> Staff { get; set; } = [];
}

public sealed class StaffStation : AuditableEntity
{
    public long StationId { get; set; }
    public long UserId { get; set; }
}

public sealed class ModifierGroup : LocalizedCatalogItem
{
    public string NormalizedName { get; set; } = "";
    public int MinSelections { get; set; }
    public int MaxSelections { get; set; } = 1;
    public ICollection<Modifier> Options { get; set; } = [];
}

public sealed class Modifier : LocalizedCatalogItem
{
    public long ModifierGroupId { get; set; }
    public decimal AdditionalPrice { get; set; }
}

public sealed class ProductModifierGroup : AuditableEntity
{
    public long ProductId { get; set; }
    public long ModifierGroupId { get; set; }
    public int DisplayOrder { get; set; }
}

public sealed class ProductVariant : LocalizedCatalogItem
{
    public long ProductId { get; set; }
    public string Sku { get; set; } = "";
    public decimal UnitPrice { get; set; }
}
