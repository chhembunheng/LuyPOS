using System.Net;
using System.Net.Http.Json;
using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Infrastructure;
using Microsoft.Extensions.DependencyInjection;

namespace LuyPOS.Api.Tests.Integration;

public sealed partial class RestaurantApiTests
{
    [PostgresFact]
    public async Task Owner_can_create_rename_move_and_delete_every_menu_level_without_losing_route_identity()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var options = (await owner.GetFromJsonAsync<MenuManagementOptions>("/api/workspace/menu/options"))!;
        Assert.Contains("/products", options.Routes);
        Assert.Contains("product.update", options.Permissions);
        var initial = (await owner.GetFromJsonAsync<CapabilityNode[]>("/api/workspace/menu"))!;
        var product = FlattenNodes(initial).Single(node => node.Route == "/products");
        var menu = await Create(new("Operations", "MODULE", null, null, null));
        var submenu = await Create(new("Back office", "SUBMODULE", menu, null, null));
        var page = await Create(new("Custom permissions", "PAGE", submenu, null, null));
        var action = await Create(new("Modify items", "PAGE_ACTION", page, null, "product.update"));
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync("/api/workspace/menu/nodes", new MenuNodeRequest("Wrong parent", "PAGE", page, null, null))).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync("/api/workspace/menu/nodes", new MenuNodeRequest("Duplicate route", "PAGE", submenu, "/products", null))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync("/api/workspace/menu/nodes", new MenuNodeRequest("Unknown action", "PAGE_ACTION", page, null, "unknown.permission"))).StatusCode);

        await Edit(menu, new("Operations center", "MODULE", null, null, null));
        await Edit(submenu, new("Daily work", "SUBMODULE", menu, null, null));
        await Edit(page, new("Item access", "PAGE", submenu, null, null));
        await Edit(action, new("Edit products", "PAGE_ACTION", page, null, "product.update"));
        await Edit(product.Id, new("Product list", "PAGE", submenu, "/products", null));
        var after = (await owner.GetFromJsonAsync<CapabilityNode[]>("/api/workspace/menu"))!;
        var custom = Assert.Single(after, node => node.Id == menu);
        Assert.Equal("Operations center", custom.Label);
        var area = Assert.Single(custom.Children);
        Assert.Equal("Daily work", area.Label);
        var moved = Assert.Single(area.Children, node => node.Id == product.Id);
        Assert.Equal("Product list", moved.Label);
        Assert.Equal("/products", moved.Route);
        Assert.Equal("product.view", moved.Permission);
        var renamedPage = Assert.Single(area.Children, node => node.Id == page);
        Assert.Equal("Item access", renamedPage.Label);
        Assert.Equal("Edit products", Assert.Single(renamedPage.Children).Label);

        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/workspace/menu/nodes/{action}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/workspace/menu/nodes/{page}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/workspace/menu/nodes/{submenu}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/workspace/menu/nodes/{menu}")).StatusCode);
        var dashboard = FlattenNodes(initial).Single(node => node.Route == "/dashboard");
        Assert.Equal(HttpStatusCode.Conflict, (await owner.DeleteAsync($"/api/workspace/menu/nodes/{dashboard.Id}")).StatusCode);
        using (var scope = app!.Services.CreateScope())
            await StartupDataSeeder.SeedAsync(scope.ServiceProvider.GetRequiredService<LuyPosDbContext>(), app.Configuration, false);
        var persisted = FlattenNodes((await owner.GetFromJsonAsync<CapabilityNode[]>("/api/workspace/menu"))!).ToArray();
        Assert.DoesNotContain(persisted, node => new[] { menu, submenu, page, action, product.Id }.Contains(node.Id));
        Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync("/api/products")).StatusCode);

        var replacementMenu = await Create(new("New catalog", "MODULE", null, null, null));
        var replacementSubmenu = await Create(new("Inventory tools", "SUBMODULE", replacementMenu, null, null));
        var replacement = await Create(new("Products", "PAGE", replacementSubmenu, "/products", null));
        using (var scope = app!.Services.CreateScope())
            await StartupDataSeeder.SeedAsync(scope.ServiceProvider.GetRequiredService<LuyPosDbContext>(), app.Configuration, false);
        Assert.Contains(FlattenNodes((await owner.GetFromJsonAsync<CapabilityNode[]>("/api/workspace/menu"))!), node => node.Id == replacement && node.Route == "/products");

        async Task<long> Create(MenuNodeRequest request)
        {
            var response = await owner.PostAsJsonAsync("/api/workspace/menu/nodes", request);
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            return await response.Content.ReadFromJsonAsync<long>();
        }
        async Task Edit(long id, MenuNodeRequest request)
        {
            var response = await owner.PutAsJsonAsync($"/api/workspace/menu/nodes/{id}", request);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        }
    }

    [PostgresFact]
    public async Task Simple_sidebar_groups_are_persisted_and_pages_can_move_directly_between_menus()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var initial = (await owner.GetFromJsonAsync<CapabilityNode[]>("/api/workspace/menu"))!;
        Assert.Equal(new[] { "Home", "Sales", "Restaurant", "Food & Drinks", "Stock", "Buying", "Money", "Reports", "Tables", "Staff", "Settings" }, initial.Select(menu => menu.Label));
        var sales = Assert.Single(initial, menu => menu.Label == "Sales");
        var food = Assert.Single(initial, menu => menu.Label == "Food & Drinks");
        var product = Assert.Single(food.Children, page => page.Route == "/products");
        Assert.All(initial.SelectMany(menu => menu.Children), page => Assert.Equal("PAGE", page.Kind));
        Assert.Equal("POS", Assert.Single(sales.Children, page => page.Route == "/pos").Label);
        Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync($"/api/workspace/menu/nodes/{product.Id}",
            new MenuNodeRequest("Our products", "PAGE", sales.Id, "/products", null))).StatusCode);
        using (var scope = app!.Services.CreateScope())
            await StartupDataSeeder.SeedAsync(scope.ServiceProvider.GetRequiredService<LuyPosDbContext>(), app.Configuration, false);
        var updated = (await owner.GetFromJsonAsync<CapabilityNode[]>("/api/workspace/menu"))!;
        var moved = Assert.Single(Assert.Single(updated, menu => menu.Id == sales.Id).Children, page => page.Id == product.Id);
        Assert.Equal("Our products", moved.Label);
        Assert.Equal("product.view", moved.Permission);
        Assert.DoesNotContain(Assert.Single(updated, menu => menu.Id == food.Id).Children, page => page.Id == product.Id);
    }
}
