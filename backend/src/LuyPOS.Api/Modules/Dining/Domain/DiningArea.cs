using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Dining.Domain;

public sealed class DiningArea : AuditableEntity
{
    public string Name { get; set; } = "";
    public string? NameKh { get; set; }
    public string NormalizedName { get; set; } = "";
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
}
