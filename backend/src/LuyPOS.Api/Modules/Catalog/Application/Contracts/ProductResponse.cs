using System.Text.Json.Serialization;

namespace LuyPOS.Api.Modules.Catalog.Application.Contracts;

public sealed record ProductResponse(
    long Id,
    [property: JsonPropertyName("guid")] Guid FrontendGuid,
    string Sku,
    string Name,
    string? Description,
    decimal UnitPrice,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] decimal? CostPrice,
    int QuantityOnHand,
    int ReorderLevel,
    bool IsActive,
    DateTime? CreatedAt,
    DateTime? UpdatedAt,
    ProductCatalogResponse Catalog);
