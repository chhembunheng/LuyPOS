using System.ComponentModel.DataAnnotations;

namespace LuyPOS.Api.Modules.Identity.Application.Contracts;

public sealed record EmployeeProfileRequest([Required, StringLength(100)] string Username,
    [Required, StringLength(100), EmailAddress] string Email);

public sealed record EmployeeCreateRequest([Required, StringLength(100)] string Username,
    [Required, StringLength(100), EmailAddress] string Email, [Required, StringLength(128, MinimumLength = 12)] string Password,
    [Required, StringLength(40)] string Role, [Required, MaxLength(128)] string[] Permissions,
    [MaxLength(128)] string[]? ExcludedPermissions = null, [MaxLength(50)] string[]? Roles = null);

public sealed record EmployeeAccessRequest([StringLength(128, MinimumLength = 12)] string? NewPassword,
    [Required, MaxLength(128)] string[] Permissions,
    [StringLength(40)] string? Role = null, [MaxLength(128)] string[]? ExcludedPermissions = null,
    [MaxLength(50)] string[]? Roles = null);

public sealed record EmployeeStatusRequest(bool? Enabled);

public sealed record EmployeeResponse(long Id, string Username, string Email, string? Role, string? RoleName,
    bool Enabled, string[] Permissions, string[] ExcludedPermissions, string[]? Roles = null, string[]? RoleNames = null);

public sealed record EmployeePage(EmployeeResponse[] Items, int Page, int PageSize, int Total);
