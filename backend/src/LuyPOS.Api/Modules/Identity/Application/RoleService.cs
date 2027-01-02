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
    Task ReorderAsync(MenuOrderRequest request, long actor, string sid, CancellationToken ct);
    Task UpdateMenuAsync(MenuManagementRequest request, long actor, string sid, CancellationToken ct);
    Task<long> SaveMenuNodeAsync(long? id, MenuNodeRequest request, long actor, string sid, CancellationToken ct);
    Task DeleteMenuNodeAsync(long id, long actor, string sid, CancellationToken ct);
    Task EnableAsync(EnableCapabilitiesRequest request, long actor, string sid, CancellationToken ct);
    Task<RoleSummary> SaveAsync(string? code, RoleRequest request, long actor, string sid, CancellationToken ct);
    Task DeleteAsync(string code, long actor, string sid, CancellationToken ct);
}

public sealed class RoleService(IRoleRepository roles, IAuthRepository auth) : IRoleService
{
    public async Task<RoleSummary[]> ListAsync(CancellationToken ct)
    {
        var records = await roles.ListAsync(ct);
        var counts = await roles.AssignmentCountsAsync(ct);
        return records.Select(role => ToDto(role, counts.GetValueOrDefault(role.Id))).OrderBy(x => x.Name).ToArray();
    }

    public Task<CapabilityNode[]> CatalogAsync(CancellationToken ct) => roles.CatalogAsync(ct);

    public async Task ReorderAsync(MenuOrderRequest request, long actor, string sid, CancellationToken ct)
    {
        await using var transaction = await roles.LockAsync(ct);
        if ((await auth.GetEmployeeAsync(actor, sid, ct))?.Role != PermissionCatalog.Owner)
            throw new ForbiddenException();
        await roles.ReorderAsync(request.Ids, actor, ct);
        await transaction.CommitAsync(ct);
    }

    public async Task UpdateMenuAsync(MenuManagementRequest request, long actor, string sid, CancellationToken ct)
    {
        if (request.Icons.Any(icon => icon is null || !MenuIconCatalog.IsValid(icon.Icon)) ||
            request.Icons.Select(icon => icon.Id).Distinct().Count() != request.Icons.Length)
            throw new RequestValidationException(["Choose valid menu icons."]);
        await using var transaction = await roles.LockAsync(ct);
        await RequireMenuEditorAsync(actor, sid, ct);
        await roles.ReorderAsync(request.Ids, actor, ct, request.Icons);
        await transaction.CommitAsync(ct);
    }

    public async Task<long> SaveMenuNodeAsync(long? id, MenuNodeRequest request, long actor, string sid, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Name) || request.Kind is not ("MODULE" or "SUBMODULE" or "PAGE" or "PAGE_ACTION") ||
            (request.Kind == "PAGE" ? request.Route is not null && !WorkspaceRouteCatalog.Routes.ContainsKey(request.Route) : request.Route is not null) ||
            (request.Kind == "PAGE_ACTION" ? request.Permission is null || !PermissionCatalog.All.Contains(request.Permission) : request.Permission is not null))
            throw new RequestValidationException(["Enter a name and valid page destination or action permission."]);
        await using var transaction = await roles.LockAsync(ct);
        await RequireMenuEditorAsync(actor, sid, ct);
        var menuId = await roles.SaveMenuNodeAsync(id, request with { Name = request.Name.Trim() }, actor, ct);
        await transaction.CommitAsync(ct);
        return menuId;
    }

    public async Task DeleteMenuNodeAsync(long id, long actor, string sid, CancellationToken ct)
    {
        await using var transaction = await roles.LockAsync(ct);
        await RequireMenuEditorAsync(actor, sid, ct);
        await roles.DeleteMenuNodeAsync(id, actor, ct);
        await transaction.CommitAsync(ct);
    }

    private async Task RequireMenuEditorAsync(long actor, string sid, CancellationToken ct)
    {
        var employee = await auth.GetEmployeeAsync(actor, sid, ct);
        if (employee?.Role != PermissionCatalog.Owner || !employee.Permissions.Contains("menu.view") || !employee.Permissions.Contains("menu.update"))
            throw new ForbiddenException();
    }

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
        if (PermissionCatalog.IsProtectedRole(role.Code, EnglishName(role)))
            throw new ForbiddenException();
        if (await roles.NameIsTakenAsync(name.ToLowerInvariant(), code, ct))
            throw new ConflictException("A role with that name already exists.");

        if (role.Translations.SingleOrDefault(t => t.Language?.Code != "km") is { } translation)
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
        var count = await roles.AssignmentCountAsync(role.Id, ct);
        await transaction.CommitAsync(ct);
        return ToDto(role, count);
    }

    public async Task DeleteAsync(string code, long actor, string sid, CancellationToken ct)
    {
        // Employee assignment changes use the same lock, so a role cannot be assigned while it is being deleted.
        await using var transaction = await roles.LockAsync(ct);
        if ((await auth.GetEmployeeAsync(actor, sid, ct))?.Role != PermissionCatalog.Owner)
            throw new ForbiddenException();
        var role = await roles.FindAsync(code, ct) ?? throw new NotFoundException("Role was not found.");
        if (PermissionCatalog.IsProtectedRole(role.Code, EnglishName(role)))
            throw new ForbiddenException();
        if (await roles.AssignmentCountAsync(role.Id, ct) > 0)
            throw new ConflictException("Reassign all employees with this role before deleting it.");

        role.DeletedAt = DateTime.UtcNow;
        roles.Audit(actor, "role.delete", role);
        await roles.SaveAsync(ct);
        await transaction.CommitAsync(ct);
    }

    private static RoleSummary ToDto(Role role, int employeeCount) => new(role.Code!, EnglishName(role) ?? role.Code!,
        role.Code is PermissionCatalog.Owner or PermissionCatalog.Staff,
        role.Code == PermissionCatalog.Owner ? PermissionCatalog.All.Order().ToArray() : role.RolePermissions
            .Where(x => x.DeletedAt == null && x.Permission.DeletedAt == null)
            .Select(x => x.Permission.Slug).Order().ToArray(),
        PermissionCatalog.IsProtectedRole(role.Code, EnglishName(role)), employeeCount, EmployeeAccess.RoleLabel(role, "km"));

    private static string? EnglishName(Role role) =>
        role.Translations.FirstOrDefault(t => t.Language?.Code != "km")?.Name;
}