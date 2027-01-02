namespace LuyPOS.Api.Modules.Identity.Application.Contracts;

public sealed record AccountProfile(string Username, string Email, string Role, string? Avatar, string? DisplayName = null, string? RoleKh = null, string? DisplayNameEn = null);
public sealed record ChangePasswordRequest(string CurrentPassword, string NewPassword, string ConfirmPassword);
