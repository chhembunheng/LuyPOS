using System.ComponentModel.DataAnnotations;

namespace LuyPOS.Api.Modules.Catalog.Application.Contracts;

public class CatalogListQuery
{
    [StringLength(100)] public string? Search { get; set; }
    [Range(1, 1000000)] public int Page { get; set; } = 1;
    [Range(1, 100)] public int PageSize { get; set; } = 25;
    public bool? Active { get; set; }
}

public sealed class ProductListQuery : CatalogListQuery
{
    [Range(1, long.MaxValue)] public long? CategoryId { get; set; }
    [Range(1, long.MaxValue)] public long? StationId { get; set; }
}

public sealed record CatalogPage<T>(T[] Items, int Page, int PageSize, int Total);
public sealed record CatalogReference(long Id, string Name, string? NameKh);
public sealed record ProductOptions(CatalogReference[] Categories, CatalogReference[] Stations, CatalogReference[] ModifierGroups);

public sealed record CategoryRequest([Required, StringLength(160)] string Name, [StringLength(160)] string? NameKh,
    [StringLength(500)] string? Description, [Range(0, 1000000)] int DisplayOrder, bool IsActive = true);
public sealed record CategoryResponse(long Id, string Name, string? NameKh, string? Description, int DisplayOrder, bool IsActive);

public sealed record StationRequest([Required, StringLength(160)] string Name, [StringLength(160)] string? NameKh,
    [Required, RegularExpression("^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$")] string Code, [Required] string Kind,
    [Range(0, 1000000)] int DisplayOrder, bool IsActive = true);
public sealed record StationResponse(long Id, string Name, string? NameKh, string Code, string Kind, int DisplayOrder, bool IsActive);
public sealed record StationAssignmentRequest([Required, MaxLength(500)] long[] EmployeeIds);
public sealed record StationEmployee(long Id, string Username, bool Enabled, string? DisplayName = null, string? DisplayNameEn = null);
public sealed record StationAssignments(StationEmployee[] Employees, long[] EmployeeIds);

public sealed record ModifierRequest([Range(1, long.MaxValue)] long? Id, [Required, StringLength(160)] string Name,
    [StringLength(160)] string? NameKh, decimal AdditionalPrice, [Range(0, 1000000)] int DisplayOrder, bool IsActive = true);
public sealed record ModifierGroupRequest([Required, StringLength(160)] string Name, [StringLength(160)] string? NameKh,
    [Range(0, 50)] int MinSelections, [Range(1, 50)] int MaxSelections, [Range(0, 1000000)] int DisplayOrder,
    [Required, MaxLength(50)] ModifierRequest[] Options, bool IsActive = true);
public sealed record ModifierResponse(long Id, string Name, string? NameKh, decimal AdditionalPrice, int DisplayOrder, bool IsActive);
public sealed record ModifierGroupResponse(long Id, string Name, string? NameKh, int MinSelections, int MaxSelections,
    bool IsRequired, int DisplayOrder, bool IsActive, ModifierResponse[] Options);

public sealed record VariantRequest([Required, StringLength(160)] string Name, [StringLength(160)] string? NameKh,
    [Required, RegularExpression("^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$")] string Sku, decimal UnitPrice,
    [Range(0, 1000000)] int DisplayOrder, bool IsActive = true);
public sealed record VariantResponse(long Id, long ProductId, string Name, string? NameKh, string Sku, decimal UnitPrice,
    int DisplayOrder, bool IsActive);
public sealed record VariantProduct(long Id, string Sku, string Name, string? NameKh);

public sealed record ProductCatalogRequest(
    [Range(1, long.MaxValue)] long? CategoryId, [Range(1, long.MaxValue)] long? StationId,
    [StringLength(160)] string? NameKh, [StringLength(500)] string? DescriptionKh,
    [StringLength(1000)] string? ImageUrl, [Required] string ProductType,
    [Required] string StockTrackingMode, [Range(0, 1440)] int? PreparationMinutes,
    [Range(0, 1000000)] int DisplayOrder, bool IsFeatured, [Required, MaxLength(50)] long[] ModifierGroupIds);

public sealed record ProductCatalogResponse(long? CategoryId, long? StationId, string? NameKh, string? DescriptionKh,
    string? ImageUrl, string ProductType, string StockTrackingMode, int? PreparationMinutes, int DisplayOrder,
    bool IsFeatured, long[] ModifierGroupIds);
