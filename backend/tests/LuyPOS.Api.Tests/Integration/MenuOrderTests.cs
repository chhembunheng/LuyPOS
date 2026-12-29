using System.Net;
using System.Net.Http.Json;
using LuyPOS.Api.Modules.Identity.Application.Contracts;

namespace LuyPOS.Api.Tests.Integration;

public sealed partial class RestaurantApiTests
{
    [PostgresFact]
    public async Task Owner_can_reorder_menu_catalog_and_all_employees_can_read_the_saved_order()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/workspace/menu")).StatusCode);
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var catalog = (await owner.GetFromJsonAsync<CapabilityNode[]>("/api/roles/catalog"))!;
        var ids = Flatten(Reverse(catalog)).ToArray();
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync("/api/roles/catalog/order", new MenuOrderRequest([ids[0]]))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.PutAsJsonAsync("/api/roles/catalog/order", new MenuOrderRequest(ids))).StatusCode);
        var saved = (await owner.GetFromJsonAsync<CapabilityNode[]>("/api/workspace/menu"))!;
        Assert.Equal(ids, Flatten(saved).ToArray());
        var password = NewPassword();
        var response = await owner.PostAsJsonAsync("/api/employees", new EmployeeCreateRequest("menu-staff", "menu-staff@example.test", password, "STAFF", []));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        using var staff = await LoginAsync("menu-staff", password);
        Assert.Equal(HttpStatusCode.OK, (await staff.GetAsync("/api/workspace/menu")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.PutAsJsonAsync("/api/roles/catalog/order", new MenuOrderRequest(ids))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.PutAsJsonAsync("/api/workspace/menu", new MenuManagementRequest(ids, []))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/workspace/menu/options")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.PostAsJsonAsync("/api/workspace/menu/nodes", new MenuNodeRequest("Unauthorized", "MODULE", null, null, null))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.DeleteAsync($"/api/workspace/menu/nodes/{ids[0]}")).StatusCode);
    }

    [PostgresFact]
    public async Task Owner_can_save_menu_icons_and_order_together()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PutAsJsonAsync("/api/workspace/menu", new MenuManagementRequest([1], []))).StatusCode);
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var catalog = (await owner.GetFromJsonAsync<CapabilityNode[]>("/api/workspace/menu"))!;
        var ids = Flatten(Reverse(catalog)).ToArray();
        var menu = catalog.First();
        var submenu = menu.Children.First();
        var page = submenu.Children.First();
        var action = catalog.SelectMany(m => m.Children).SelectMany(s => s.Children).SelectMany(p => p.Children).First();
        var changes = new[] { new MenuIconChange(menu.Id, "list-tree"), new MenuIconChange(submenu.Id, "folder"), new MenuIconChange(page.Id, "file-text"), new MenuIconChange(action.Id, "eye") };
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync("/api/workspace/menu", new MenuManagementRequest(ids, [new(menu.Id, "invalid-icon")]))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync("/api/workspace/menu", new MenuManagementRequest(ids, [new(0, "folder")]))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.PutAsJsonAsync("/api/workspace/menu", new MenuManagementRequest(ids, changes))).StatusCode);
        var saved = (await owner.GetFromJsonAsync<CapabilityNode[]>("/api/workspace/menu"))!;
        Assert.Equal(ids, Flatten(saved).ToArray());
        var savedNodes = FlattenNodes(saved).ToDictionary(node => node.Id);
        foreach (var change in changes) Assert.Equal(change.Icon, savedNodes[change.Id].Icon);
        Assert.Contains(savedNodes.Values, node => node.Kind == "PAGE" && node.Permission == "menu.view");
        Assert.Equal(HttpStatusCode.NoContent, (await owner.PutAsJsonAsync("/api/workspace/menu", new MenuManagementRequest(ids, [new(menu.Id, null)]))).StatusCode);
        Assert.Null(FlattenNodes((await owner.GetFromJsonAsync<CapabilityNode[]>("/api/workspace/menu"))!).Single(node => node.Id == menu.Id).Icon);
    }

    private static IEnumerable<CapabilityNode> FlattenNodes(IEnumerable<CapabilityNode> nodes) =>
        nodes.SelectMany(node => new[] { node }.Concat(FlattenNodes(node.Children)));

    private static CapabilityNode[] Reverse(CapabilityNode[] nodes) =>
        nodes.Reverse().Select(node => node with { Children = Reverse(node.Children) }).ToArray();

    private static IEnumerable<long> Flatten(IEnumerable<CapabilityNode> nodes) =>
        nodes.SelectMany(node => new[] { node.Id }.Concat(Flatten(node.Children)));
}
