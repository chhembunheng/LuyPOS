namespace LuyPOS.Api.Modules.RestaurantSettings.Domain;

public sealed class Branch
{
    public const long MainId = 1;
    public long Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string? Address { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class EmployeeBranch
{
    public long UserId { get; set; }
    public long BranchId { get; set; }
    public Branch Branch { get; set; } = null!;
}
