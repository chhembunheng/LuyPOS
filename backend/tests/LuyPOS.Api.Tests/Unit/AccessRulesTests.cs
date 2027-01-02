using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Tests.Unit;

public sealed class AccessRulesTests
{
    [Fact]
    public void Password_policy_accepts_eight_characters_and_rejects_values_outside_the_range()
    {
        Assert.False(EmployeeRules.ValidPassword(null));
        Assert.False(EmployeeRules.ValidPassword("1234567"));
        Assert.False(EmployeeRules.ValidPassword("        "));
        Assert.True(EmployeeRules.ValidPassword("12345678"));
        Assert.True(EmployeeRules.ValidPassword(new string('a', 128)));
        Assert.False(EmployeeRules.ValidPassword(new string('a', 129)));
    }
    [Fact]
    public void Every_permission_has_a_catalog_page_and_presets_grant_only_assignable_permissions()
    {
        Assert.All(PermissionCatalog.All, code => Assert.Contains(code.Split('.')[0], CapabilityTree.Pages.Keys));
        Assert.All(PermissionCatalog.Presets.Values.SelectMany(grants => grants),
            code => Assert.True(CapabilityTree.IsAssignable(code), code));
    }

    [Fact]
    public void Legacy_roles_are_ignored_and_owner_takes_precedence()
    {
        Assert.Null(PermissionCatalog.RoleOf(["Admin", null]));
        Assert.Equal("CUSTOM_a", PermissionCatalog.RoleOf(["STAFF", "CUSTOM_a"]));
        Assert.Equal("OWNER", PermissionCatalog.RoleOf(["CUSTOM_a", "OWNER"]));

        var staff = new User
        {
            UserRoles = [new UserRole { Role = new Role { Code = "STAFF", RolePermissions =
                [new RolePermission { Permission = new Permission { Slug = "product.view" } }] } }],
            UserPermissions = [new UserPermission { IsDenied = true, Permission = new Permission { Slug = "product.view" } }]
        };
        Assert.Empty(EmployeeAccess.EffectivePermissions(staff));
    }

    [Fact]
    public void Invalid_payment_language_and_money_preferences_are_rejected()
    {
        var error = Assert.Throws<RequestValidationException>(() =>
            RestaurantPreferences.Validate("EUR", -1m, 101m, 0m, "http://logo.test/", "Asia/Phnom_Penh",
                ["CRYPTO"], ["en"], "km"));
        Assert.Equal(5, error.Errors.Count);
    }
}
