using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using LuyPOS.Api.Shared.Domain;
using Microsoft.AspNetCore.Identity;

namespace LuyPOS.Api.Modules.Identity.Application;

public sealed class AccountService(IAuthRepository repository, AvatarStorage storage)
{
    private readonly PasswordHasher<User> hasher = new();

    public async Task<AccountProfile> GetAsync(long id, string sid, CancellationToken ct)
    {
        var user = await FindAsync(id, sid, ct);
        return ToProfile(user);
    }

    public async Task<(byte[] Data, string Type)?> AvatarAsync(long id, string sid, CancellationToken ct)
    {
        var user = await FindAsync(id, sid, ct);
        var filename = user.Profile?.Avatar;
        var data = await storage.ReadAsync(filename, ct);
        return data is null ? null : (data, AvatarRules.ContentType(filename)!);
    }

    public async Task<AccountProfile> SetAvatarAsync(long id, string sid, byte[]? image, CancellationToken ct)
    {
        await using var transaction = await repository.LockAsync(shared: false, ct);
        var user = await FindAsync(id, sid, ct);
        var previous = user.Profile?.Avatar;
        var filename = image is null ? null : await storage.WriteAsync(image, ct);
        try
        {
            user.Profile ??= new UserProfile { UserId = id };
            user.Profile.Avatar = filename;
            user.Profile.DeletedAt = null;
            user.Profile.UpdatedAt = DateTime.UtcNow;
            await repository.SaveAccountAsync(id, "account.avatar.update", ct);
            await transaction.CommitAsync(ct);
        }
        catch
        {
            storage.Delete(filename);
            throw;
        }
        storage.Delete(previous);
        return ToProfile(user);
    }

    public async Task ChangePasswordAsync(long id, string sid, ChangePasswordRequest request, CancellationToken ct)
    {
        if (!EmployeeRules.ValidPassword(request.NewPassword))
            throw new RequestValidationException([EmployeeRules.PasswordLengthMessage]);
        if (request.NewPassword != request.ConfirmPassword)
            throw new RequestValidationException(["Passwords do not match."]);
        await using var transaction = await repository.LockAsync(shared: false, ct);
        var user = await FindAsync(id, sid, ct);
        if (string.IsNullOrEmpty(request.CurrentPassword) || request.CurrentPassword.Length > 128 ||
            hasher.VerifyHashedPassword(user, user.Password, request.CurrentPassword) == PasswordVerificationResult.Failed)
            throw new RequestValidationException(["Current password is incorrect."]);
        if (request.CurrentPassword == request.NewPassword)
            throw new RequestValidationException(["Choose a different password."]);
        user.Password = hasher.HashPassword(user, request.NewPassword);
        user.UpdatedAt = DateTime.UtcNow;
        await repository.RevokeOtherSessionsAsync(id, sid, ct);
        await repository.SaveAccountAsync(id, "account.password.change", ct);
        await transaction.CommitAsync(ct);
    }

    private async Task<User> FindAsync(long id, string sid, CancellationToken ct)
    {
        var user = await repository.FindAccountAsync(id, sid, ct);
        if (user is null || EmployeeAccess.RoleOf(user) is null) throw new UnauthorizedAccessException();
        return user;
    }

    private static AccountProfile ToProfile(User user)
    {
        var assigned = EmployeeAccess.RolesOf(user).Select(code => user.UserRoles.First(x => x.DeletedAt == null && x.Role.Code == code).Role).ToArray();
        return new AccountProfile(user.Name, user.Email,
            string.Join(", ", assigned.Select(role => EmployeeAccess.RoleLabel(role, "en") ?? role.Code)),
            AvatarRules.ContentType(user.Profile?.Avatar) is null ? null : user.Profile!.Avatar,
            EmployeeAccess.DisplayName(user),
            string.Join(", ", assigned.Select(role => EmployeeAccess.RoleLabel(role, "km") ?? EmployeeAccess.RoleLabel(role, "en") ?? role.Code)), EmployeeAccess.DisplayName(user, "en"));
    }
}