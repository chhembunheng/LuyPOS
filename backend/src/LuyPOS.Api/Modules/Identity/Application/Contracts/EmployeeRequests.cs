using System.ComponentModel.DataAnnotations;
using LuyPOS.Api.Modules.Identity.Domain;

namespace LuyPOS.Api.Modules.Identity.Application.Contracts;

public sealed record EmployeeProfileRequest([Required, StringLength(100)] string Username,
    [Required, StringLength(100), EmailAddress] string Email);

public sealed record EmployeeCreateRequest([Required, StringLength(100)] string Username,
    [Required, StringLength(100), EmailAddress] string Email, [Required, StringLength(EmployeeRules.MaximumPasswordLength, MinimumLength = EmployeeRules.MinimumPasswordLength, ErrorMessage = EmployeeRules.PasswordLengthMessage)] string Password,
    [Required, StringLength(40)] string Role, [Required, MaxLength(128)] string[] Permissions,
    [MaxLength(128)] string[]? ExcludedPermissions = null, [MaxLength(50)] string[]? Roles = null);

public sealed record EmployeeAccessRequest([StringLength(EmployeeRules.MaximumPasswordLength, MinimumLength = EmployeeRules.MinimumPasswordLength, ErrorMessage = EmployeeRules.PasswordLengthMessage)] string? NewPassword,
    [Required, MaxLength(128)] string[] Permissions,
    [StringLength(40)] string? Role = null, [MaxLength(128)] string[]? ExcludedPermissions = null,
    [MaxLength(50)] string[]? Roles = null);

public sealed record EmployeeStatusRequest(bool? Enabled);

public sealed record EmployeeResponse(long Id, string Username, string Email, string? Role, string? RoleName,
    bool Enabled, string[] Permissions, string[] ExcludedPermissions, string[]? Roles = null, string[]? RoleNames = null, string? DisplayName = null, string[]? RoleNamesKh = null, string? DisplayNameEn = null);

public sealed record EmployeePage(EmployeeResponse[] Items, int Page, int PageSize, int Total);
