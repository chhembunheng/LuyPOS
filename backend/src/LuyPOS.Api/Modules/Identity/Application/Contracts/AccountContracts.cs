namespace LuyPOS.Api.Modules.Identity.Application.Contracts;

public sealed record AccountProfile(string Username, string Email, string Role, string? Avatar);
public sealed record ChangePasswordRequest(string CurrentPassword, string NewPassword, string ConfirmPassword);
