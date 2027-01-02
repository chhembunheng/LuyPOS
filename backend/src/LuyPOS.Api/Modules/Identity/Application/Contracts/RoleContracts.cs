using System.ComponentModel.DataAnnotations;

namespace LuyPOS.Api.Modules.Identity.Application.Contracts;

public sealed record RoleOption(string Code, string Name, string? NameKh = null);
public sealed record RoleSummary(string Code, string Name, bool IsBuiltIn, string[] Permissions, bool IsProtected, int EmployeeCount, string? NameKh = null);
public sealed record RoleRequest([Required, StringLength(100, MinimumLength = 2)] string Name,
    [Required, MaxLength(128)] string[] Permissions);
public sealed record CapabilityNode(string Label, string Kind, string? Permission, bool CanAssign, CapabilityNode[] Children,
    bool IsEnabled = true, bool CanEnable = false, long Id = 0, string? Icon = null, string? Route = null, bool CustomName = false, string? Slug = null);
public sealed record MenuOrderRequest([Required, MinLength(1), MaxLength(512)] long[] Ids);
public sealed record MenuIconChange(long Id, string? Icon);
public sealed record MenuManagementRequest([Required, MinLength(1), MaxLength(512)] long[] Ids,
    [Required, MaxLength(512)] MenuIconChange[] Icons);
public sealed record MenuNodeRequest([Required, StringLength(100, MinimumLength = 1)] string Name,
    [Required, StringLength(16)] string Kind, long? ParentId, [StringLength(255)] string? Route, [StringLength(128)] string? Permission);
public sealed record MenuManagementOptions(string[] Routes, string[] Permissions);
public sealed record EnableCapabilitiesRequest([Required, MinLength(1), MaxLength(20)] string[] Permissions);
