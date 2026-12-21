using LuyPOS.Api.Shared.Domain;
namespace LuyPOS.Api.Modules.Catalog.Domain;

public sealed class Product : AuditableEntity
{
    public Guid FrontendGuid { get; set; } = Guid.NewGuid();
    public string Sku { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal CostPrice { get; set; }
    public int QuantityOnHand { get; set; }
    public int ReorderLevel { get; set; }
    public bool IsActive { get; set; } = true;
    public long? CategoryId { get; set; }
    public long? StationId { get; set; }
    public string? NameKh { get; set; }
    public string? DescriptionKh { get; set; }
    public string? ImageUrl { get; set; }
    public ProductKind ProductType { get; set; } = ProductKind.OTHER;
    public StockTrackingMode StockTrackingMode { get; set; } = StockTrackingMode.NONE;
    public int? PreparationMinutes { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsFeatured { get; set; }
    public ICollection<ProductModifierGroup> ModifierGroups { get; set; } = [];
}
