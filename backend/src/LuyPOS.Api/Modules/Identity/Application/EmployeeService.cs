using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using LuyPOS.Api.Shared.Domain;
using LuyPOS.Api.Shared.Application;
using Microsoft.AspNetCore.Identity;

namespace LuyPOS.Api.Modules.Identity.Application;

public interface IEmployeeService
{
    Task<EmployeePage> ListAsync(string? search, int page, int pageSize, bool includeGrants, CancellationToken ct);
    Task<EmployeeResponse> CreateAsync(EmployeeCreateRequest request, long actor, string sid, CancellationToken ct);
    Task<EmployeeResponse> UpdateAsync(long id, EmployeeProfileRequest request, long actor, string sid, CancellationToken ct);
    Task<EmployeeResponse> UpdateAccessAsync(long id, EmployeeAccessRequest request, long actor, string sid, CancellationToken ct);
    Task<EmployeeResponse> SetStatusAsync(long id, bool enabled, long actor, string sid, CancellationToken ct);
}

public sealed class EmployeeService(IEmployeeRepository employees, IAuthRepository auth) : IEmployeeService
{
    private readonly PasswordHasher<User> hasher = new();

    public async Task<EmployeePage> ListAsync(string? search, int page, int pageSize, bool includeGrants, CancellationToken ct)
    {
        var (users, total) = await employees.ListAsync(search?.Trim().ToLowerInvariant() ?? "", page, pageSize, ct);
        return new EmployeePage(users.Select(x => ToDto(x, includeGrants)).ToArray(), page, pageSize, total);
    }

    public async Task<EmployeeResponse> CreateAsync(EmployeeCreateRequest request, long actor, string sid, CancellationToken ct)
    {
        if (!EmployeeRules.ValidPassword(request.Password))
            throw new RequestValidationException(["Provide a password of 12 to 128 characters."]);

        await using var transaction = await employees.LockAsync(ct);
        await AuthorizeAsync(actor, sid, null, ct);
        var user = new User { Enabled = true };
        await SetProfileAsync(user, request.Username, request.Email, ct);
        user.Password = hasher.HashPassword(user, request.Password);
        await AssignRoleAsync(user, request.Role, ct);
        await SetPermissionsAsync(user, request.Role, request.Permissions, request.ExcludedPermissions ?? [], ct);
        employees.Add(user);
        await employees.SaveAsync(ct);
        await SaveAuditAsync(actor, "employee.create", user.Id, ct);
        await transaction.CommitAsync(ct);
        return ToDto(user, true);
    }

    public async Task<EmployeeResponse> UpdateAsync(long id, EmployeeProfileRequest request, long actor, string sid, CancellationToken ct)
    {
        await using var transaction = await employees.LockAsync(ct);
        var editor = await AuthorizeAsync(actor, sid, "staff.update", ct);
        var user = await FindAsync(id, ct);
        EnsureTargetAllowed(editor, user);
        await SetProfileAsync(user, request.Username, request.Email, ct);
        await SaveAuditAsync(actor, "employee.update", id, ct);
        await transaction.CommitAsync(ct);
        return ToDto(user, editor.Role == PermissionCatalog.Owner);
    }

    public async Task<EmployeeResponse> UpdateAccessAsync(long id, EmployeeAccessRequest request, long actor, string sid, CancellationToken ct)
    {
        await using var transaction = await employees.LockAsync(ct);
        await AuthorizeAsync(actor, sid, null, ct);
        var user = await FindAsync(id, ct);
        var currentRole = EmployeeAccess.RoleOf(user);
        var role = request.Role ?? currentRole ?? PermissionCatalog.Staff;
        if (currentRole is null)
        {
            if (!EmployeeRules.ValidPassword(request.NewPassword))
                throw new RequestValidationException(["Set a new password before enrolling a legacy employee."]);

            await SetProfileAsync(user, user.Name, user.Email, ct);
            user.Enabled = true;
        }

        if (currentRole != role)
        {
            if (currentRole == PermissionCatalog.Owner && user.Enabled)
                EmployeeRules.EnsureOwnerRemains(true, await employees.ActiveOwnerCountAsync(ct));
            await AssignRoleAsync(user, role, ct);
        }

        await SetPermissionsAsync(user, role, request.Permissions, request.ExcludedPermissions ?? [], ct);
        if (request.NewPassword is not null)
        {
            if (!EmployeeRules.ValidPassword(request.NewPassword))
                throw new RequestValidationException(["Use a password of 12 to 128 characters."]);
            user.Password = hasher.HashPassword(user, request.NewPassword);
            await employees.RevokeSessionsAsync(id, ct);
        }

        await SaveAuditAsync(actor, "employee.access.update", id, ct);
        await transaction.CommitAsync(ct);
        return ToDto(user, true);
    }

    public async Task<EmployeeResponse> SetStatusAsync(long id, bool enabled, long actor, string sid, CancellationToken ct)
    {
        await using var transaction = await employees.LockAsync(ct);
        var editor = await AuthorizeAsync(actor, sid, enabled ? null : "staff.deactivate", ct);
        var user = await FindAsync(id, ct);
        EnsureTargetAllowed(editor, user);
        var role = EmployeeAccess.RoleOf(user);
        if (enabled && role is null)
            throw new ConflictException("Enroll this account and set a new password before enabling it.");
        if (user.Enabled && !enabled && role == PermissionCatalog.Owner)
            EmployeeRules.EnsureOwnerRemains(true, await employees.ActiveOwnerCountAsync(ct));

        user.Enabled = enabled;
        if (!enabled)
            await employees.RevokeSessionsAsync(id, ct);
        await SaveAuditAsync(actor, enabled ? "employee.enable" : "employee.deactivate", id, ct);
        await transaction.CommitAsync(ct);
        return ToDto(user, editor.Role == PermissionCatalog.Owner);
    }

    private async Task<EmployeeSession> AuthorizeAsync(long actor, string sid, string? permission, CancellationToken ct)
    {
        var employee = await auth.GetEmployeeAsync(actor, sid, ct);
        if (employee is null)
            throw new UnauthorizedAccessException();
        if (employee.Role != PermissionCatalog.Owner && (permission is null || !employee.Permissions.Contains(permission)))
            throw new ForbiddenException();
        return employee;
    }

    private static void EnsureTargetAllowed(EmployeeSession editor, User target)
    {
        if (editor.Role != PermissionCatalog.Owner && EmployeeAccess.RoleOf(target) is null or PermissionCatalog.Owner)
            throw new ForbiddenException();
    }

    private async Task AssignRoleAsync(User user, string code, CancellationToken ct)
    {
        var role = await employees.RoleAsync(code, ct)
            ?? throw new RequestValidationException(["Choose a role that exists."]);
        foreach (var link in user.UserRoles.Where(x => x.DeletedAt == null && x.Role.Code != null))
            link.DeletedAt = DateTime.UtcNow;
        user.UserRoles.Add(new UserRole { Role = role });
    }

    private async Task SetProfileAsync(User user, string username, string email, CancellationToken ct)
    {
        username = username.Trim();
        email = email.Trim().ToLowerInvariant();
        EmployeeRules.ValidateIdentity(username, email);
        if (await employees.IdentityInUseAsync(username, email, user.Id == 0 ? null : user.Id, ct))
            throw new ConflictException("Username or email is already in use.");

        user.Name = username;
        user.Email = email;
    }

    private async Task SetPermissionsAsync(User user, string role, string[] codes, string[] exclusions, CancellationToken ct)
    {
        var requested = codes.Concat(exclusions).Distinct(StringComparer.Ordinal).ToArray();
        if ((role == PermissionCatalog.Owner && requested.Length > 0) ||
            requested.Any(code => !CapabilityTree.IsAssignable(code)) || codes.Intersect(exclusions).Any())
            throw new RequestValidationException(["Choose individual permissions to allow or deny. Owners have full access."]);

        var permissions = await employees.PermissionsAsync(requested, ct);
        if (permissions.Count != requested.Length)
            throw new RequestValidationException(["A selected permission is unavailable."]);

        var active = user.UserPermissions.Where(link => link.DeletedAt == null).ToDictionary(x => x.PermissionId);
        foreach (var link in active.Values.Where(link => !requested.Contains(link.Permission.Slug)))
            link.DeletedAt = DateTime.UtcNow;
        foreach (var permission in permissions)
        {
            var denied = exclusions.Contains(permission.Slug);
            if (active.TryGetValue(permission.Id, out var link))
                link.IsDenied = denied;
            else
                user.UserPermissions.Add(new UserPermission { Permission = permission, IsDenied = denied });
        }
    }

    private async Task<User> FindAsync(long id, CancellationToken ct) =>
        await employees.FindAsync(id, ct) ?? throw new NotFoundException("Employee was not found.");

    private async Task SaveAuditAsync(long actor, string action, long id, CancellationToken ct)
    {
        employees.Audit(actor, action, id);
        await employees.SaveAsync(ct);
    }

    private static EmployeeResponse ToDto(User user, bool includeGrants)
    {
        var role = EmployeeAccess.RoleOf(user);
        var roleName = user.UserRoles.FirstOrDefault(x => x.DeletedAt == null && x.Role.Code == role)
            ?.Role.Translations.FirstOrDefault()?.Name;
        return new EmployeeResponse(user.Id, user.Name, user.Email, role, roleName, user.Enabled,
            includeGrants ? EmployeeAccess.DirectPermissions(user) : [],
            includeGrants ? EmployeeAccess.DeniedPermissions(user) : []);
    }
}
