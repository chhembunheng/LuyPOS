using LuyPOS.Api.Modules.Identity.Domain;

namespace LuyPOS.Api.Tests.Unit;

public sealed class MenuManagementTests
{
    [Fact]
    public void Menu_management_permissions_are_owner_only_and_require_activation()
    {
        Assert.All(new[] { "menu.view", "menu.update" }, permission =>
        {
            Assert.Contains(permission, PermissionCatalog.All);
            Assert.False(CapabilityTree.IsAssignable(permission));
            Assert.True(CapabilityTree.RequiresActivation(permission));
        });
    }

    [Theory]
    [InlineData("folder", true)]
    [InlineData("list-tree", true)]
    [InlineData(null, true)]
    [InlineData("<script>", false)]
    [InlineData("constructor", false)]
    public void Menu_icons_use_a_known_catalog(string? icon, bool valid) => Assert.Equal(valid, MenuIconCatalog.IsValid(icon));
}
