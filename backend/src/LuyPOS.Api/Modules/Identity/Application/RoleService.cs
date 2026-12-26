using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Identity.Application;

public interface IRoleService
{
    Task<RoleSummary[]> ListAsync(CancellationToken ct);
    Task<CapabilityNode[]> CatalogAsync(CancellationToken ct);
    Task EnableAsync(EnableCapabilitiesRequest request, long actor, string sid, CancellationToken ct);
    Task<RoleSummary> SaveAsync(string? code, RoleRequest request, long actor, string sid, CancellationToken ct);
}

public sealed class RoleService(IRoleRepository roles, IAuthRepository auth) : IRoleService
{
    public async Task<RoleSummary[]> ListAsync(CancellationToken ct) =>
        (await roles.ListAsync(ct)).Select(ToDto).OrderBy(x => x.Name).ToArray();

    public Task<CapabilityNode[]> CatalogAsync(CancellationToken ct) => roles.CatalogAsync(ct);

    public async Task EnableAsync(EnableCapabilitiesRequest request, long actor, string sid, CancellationToken ct)
    {
        if (request.Permissions.Any(x => x is null || !CapabilityTree.RequiresActivation(x)))
            throw new RequestValidationException(["Choose capabilities that require activation from the catalog."]);
        await using var transaction = await roles.LockAsync(ct);
        if ((await auth.GetEmployeeAsync(actor, sid, ct))?.Role != PermissionCatalog.Owner)
            throw new ForbiddenException();
        await roles.EnableAsync(request.Permissions, actor, ct);
        await transaction.CommitAsync(ct);
    }

    public async Task<RoleSummary> SaveAsync(string? code, RoleRequest request, long actor, string sid, CancellationToken ct)
    {
        var name = request.Name.Trim();
        if (name.Length < 2 || request.Permissions.Any(x => !CapabilityTree.IsAssignable(x)))
            throw new RequestValidationException(["Enter a role name and choose assignable permissions from the catalog."]);

        await using var transaction = await roles.LockAsync(ct);
        if ((await auth.GetEmployeeAsync(actor, sid, ct))?.Role != PermissionCatalog.Owner)
            throw new ForbiddenException();
        var role = code is null ? new Role { Code = $"CUSTOM_{Guid.NewGuid():N}" }
            : await roles.FindAsync(code, ct) ?? throw new NotFoundException("Role was not found.");
        if (PermissionCatalog.IsProtectedRole(role.Code, role.Translations.FirstOrDefault()?.Name))
            throw new ForbiddenException();
        if (await roles.NameIsTakenAsync(name.ToLowerInvariant(), code, ct))
            throw new ConflictException("A role with that name already exists.");

        if (role.Translations.SingleOrDefault() is { } translation)
            translation.Name = name;
        else
            role.Translations.Add(new RoleTranslation { Name = name });
        if (code is null)
            roles.Add(role);

        var requested = request.Permissions.Distinct(StringComparer.Ordinal).ToArray();
        var permissions = await roles.PermissionsAsync(requested, ct);
        if (permissions.Count != requested.Length)
            throw new RequestValidationException(["One or more permissions are unavailable."]);
        foreach (var link in role.RolePermissions.Where(x => x.DeletedAt == null && !requested.Contains(x.Permission.Slug)))
            link.DeletedAt = DateTime.UtcNow;
        var retained = role.RolePermissions.Where(x => x.DeletedAt == null).Select(x => x.PermissionId).ToHashSet();
        foreach (var permission in permissions.Where(x => !retained.Contains(x.Id)))
            role.RolePermissions.Add(new RolePermission { Permission = permission });

        await roles.SaveAsync(ct);
        roles.Audit(actor, code is null ? "role.create" : "role.update", role);
        await roles.SaveAsync(ct);
        await transaction.CommitAsync(ct);
        return ToDto(role);
    }

    private static RoleSummary ToDto(Role role) => new(role.Code!, role.Translations.FirstOrDefault()?.Name ?? role.Code!,
        role.Code is PermissionCatalog.Owner or PermissionCatalog.Staff,
        role.Code == PermissionCatalog.Owner ? PermissionCatalog.All.Order().ToArray() : role.RolePermissions
            .Where(x => x.DeletedAt == null && x.Permission.DeletedAt == null)
            .Select(x => x.Permission.Slug).Order().ToArray(),
        PermissionCatalog.IsProtectedRole(role.Code, role.Translations.FirstOrDefault()?.Name));
}
