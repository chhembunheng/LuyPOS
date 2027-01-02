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
        var (users, total) = await employees.ListAsync(search?.Trim().ToLowerInvariant() ?? "", page, pageSize, includeGrants, ct);
        return new EmployeePage(users.Select(x => ToDto(x, includeGrants)).ToArray(), page, pageSize, total);
    }

    public async Task<EmployeeResponse> CreateAsync(EmployeeCreateRequest request, long actor, string sid, CancellationToken ct)
    {
        if (!EmployeeRules.ValidPassword(request.Password))
            throw new RequestValidationException([EmployeeRules.PasswordLengthMessage]);

        await using var transaction = await employees.LockAsync(ct);
        await AuthorizeAsync(actor, sid, null, ct);
        var user = new User { Enabled = true };
        await SetProfileAsync(user, request.Username, request.Email, ct);
        user.Password = hasher.HashPassword(user, request.Password);
        var roles = request.Roles ?? [request.Role];
        await AssignRolesAsync(user, roles, ct);
        await SetPermissionsAsync(user, EmployeeAccess.RoleOf(user)!, request.Permissions, request.ExcludedPermissions ?? [], ct);
        employees.Add(user);
        await employees.SaveAsync(ct);
        if (EmployeeAccess.RoleOf(user) != PermissionCatalog.Owner)
            await employees.AssignCurrentBranchAsync(user.Id, ct);
        await SaveAuditAsync(actor, "employee.create", user.Id, ct);
        await transaction.CommitAsync(ct);
        return ToDto(user, true);
    }

    public async Task<EmployeeResponse> UpdateAsync(long id, EmployeeProfileRequest request, long actor, string sid, CancellationToken ct)
    {
        await using var transaction = await employees.LockAsync(ct);
        var editor = await AuthorizeAsync(actor, sid, "staff.update", ct);
        var user = await FindAsync(id, ct);
        await EnsureTargetAllowedAsync(editor, user, ct);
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
        var currentRoles = EmployeeAccess.RolesOf(user);
        var roles = request.Roles ?? (request.Role is { } selected ? [selected] :
            currentRoles.Length > 0 ? currentRoles : [PermissionCatalog.Staff]);
        var role = PermissionCatalog.RoleOf(roles);
        if (currentRole is null)
        {
            if (!EmployeeRules.ValidPassword(request.NewPassword))
                throw new RequestValidationException(["Set a new password before enrolling a legacy employee."]);

            await SetProfileAsync(user, user.Name, user.Email, ct);
            user.Enabled = true;
            await employees.AssignCurrentBranchAsync(user.Id, ct);
        }

        if (currentRoles.Length != roles.Length || !currentRoles.ToHashSet().SetEquals(roles))
        {
            if (currentRole == PermissionCatalog.Owner && role != PermissionCatalog.Owner && user.Enabled)
                EmployeeRules.EnsureOwnerRemains(true, await employees.ActiveOwnerCountAsync(ct));
            await AssignRolesAsync(user, roles, ct);
            if (currentRole == PermissionCatalog.Owner && role != PermissionCatalog.Owner)
                await employees.AssignCurrentBranchAsync(user.Id, ct);
        }

        await SetPermissionsAsync(user, EmployeeAccess.RoleOf(user)!, request.Permissions, request.ExcludedPermissions ?? [], ct);
        if (request.NewPassword is not null)
        {
            if (!EmployeeRules.ValidPassword(request.NewPassword))
                throw new RequestValidationException([EmployeeRules.PasswordLengthMessage]);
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
        await EnsureTargetAllowedAsync(editor, user, ct);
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

    private async Task EnsureTargetAllowedAsync(EmployeeSession editor, User target, CancellationToken ct)
    {
        if (editor.Role != PermissionCatalog.Owner && (EmployeeAccess.RoleOf(target) is null or PermissionCatalog.Owner ||
            !await employees.InCurrentBranchAsync(target.Id, ct)))
            throw new ForbiddenException();
    }

    private async Task AssignRolesAsync(User user, string[] codes, CancellationToken ct)
    {
        if (codes.Length == 0 || codes.Distinct().Count() != codes.Length ||
            codes.Any(code => code is null || code.Length > 40 ||
                (code != PermissionCatalog.Owner && code != PermissionCatalog.Staff && !PermissionCatalog.IsCustomRole(code))) ||
            (codes.Contains(PermissionCatalog.Owner) && codes.Length != 1))
            throw new RequestValidationException(["Choose valid, distinct roles. The owner role must be assigned alone."]);
        var roles = new List<Role>();
        foreach (var code in codes)
            roles.Add(await employees.RoleAsync(code, ct) ?? throw new RequestValidationException(["Choose a role that exists."]));
        foreach (var link in user.UserRoles.Where(x => x.DeletedAt == null && x.Role.Code != null && !codes.Contains(x.Role.Code)))
            link.DeletedAt = DateTime.UtcNow;
        foreach (var role in roles.Where(role => !user.UserRoles.Any(link => link.DeletedAt == null && link.Role.Code == role.Code)))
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
        var roleName = user.UserRoles.FirstOrDefault(x => x.DeletedAt == null && x.Role.Code == role) is { } link
            ? EmployeeAccess.RoleLabel(link.Role, "en") ?? link.Role.Translations.FirstOrDefault()?.Name : null;
        var roles = EmployeeAccess.RolesOf(user);
        var assigned = roles.Select(code => user.UserRoles.First(x => x.DeletedAt == null && x.Role.Code == code).Role).ToArray();
        var roleNames = assigned.Select(item => EmployeeAccess.RoleLabel(item, "en") ?? item.Translations.FirstOrDefault()?.Name ?? item.Code!).ToArray();
        var roleNamesKh = assigned.Select(item => EmployeeAccess.RoleLabel(item, "km") ?? EmployeeAccess.RoleLabel(item, "en") ?? item.Code!).ToArray();
        return new EmployeeResponse(user.Id, user.Name, user.Email, role, roleName, user.Enabled,
            includeGrants ? EmployeeAccess.DirectPermissions(user) : [],
            includeGrants ? EmployeeAccess.DeniedPermissions(user) : [], roles, roleNames, EmployeeAccess.DisplayName(user), roleNamesKh, EmployeeAccess.DisplayName(user, "en"));
    }
}
