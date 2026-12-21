using LuyPOS.Api.Modules.Identity.Domain.Entities;

namespace LuyPOS.Api.Modules.Identity.Domain;

public static class EmployeeAccess
{
    public static string? RoleOf(User user) => PermissionCatalog.RoleOf(user.UserRoles
        .Where(link => link.DeletedAt == null && link.Role.DeletedAt == null).Select(link => link.Role.Code));

    public static string[] DirectPermissions(User user) => user.UserPermissions
        .Where(link => link.DeletedAt == null && !link.IsDenied && link.Permission.DeletedAt == null)
        .Select(link => link.Permission.Slug).Where(PermissionCatalog.All.Contains).Distinct().Order().ToArray();

    public static string[] DeniedPermissions(User user) => user.UserPermissions
        .Where(link => link.DeletedAt == null && link.IsDenied && link.Permission.DeletedAt == null)
        .Select(link => link.Permission.Slug).Where(PermissionCatalog.All.Contains).Distinct().Order().ToArray();

    public static string[] EffectivePermissions(User user) => DirectPermissions(user).Concat(user.UserRoles
        .Where(link => link.DeletedAt == null && link.Role.DeletedAt == null && link.Role.Code == RoleOf(user))
        .SelectMany(link => link.Role.RolePermissions)
        .Where(link => link.DeletedAt == null && link.Permission.DeletedAt == null)
        .Select(link => link.Permission.Slug)).Where(CapabilityTree.IsAssignable)
        .Except(DeniedPermissions(user)).Order().ToArray();
}
