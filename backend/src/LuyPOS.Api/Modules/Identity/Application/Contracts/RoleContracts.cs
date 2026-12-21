using System.ComponentModel.DataAnnotations;

namespace LuyPOS.Api.Modules.Identity.Application.Contracts;

public sealed record RoleOption(string Code, string Name);
public sealed record RoleSummary(string Code, string Name, bool IsBuiltIn, string[] Permissions);
public sealed record RoleRequest([Required, StringLength(100, MinimumLength = 2)] string Name,
    [Required, MaxLength(128)] string[] Permissions);
public sealed record CapabilityNode(string Label, string Kind, string? Permission, bool CanAssign, CapabilityNode[] Children);
