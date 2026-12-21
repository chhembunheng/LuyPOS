using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Application.Contracts;

namespace LuyPOS.Api.Tests.Integration;

public sealed partial class RestaurantApiTests
{
    [PostgresFact]
    public async Task Product_configuration_and_variants_survive_legacy_updates()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var categories = await owner.GetFromJsonAsync<CatalogPage<CategoryResponse>>("/api/categories");
        Assert.Empty(categories!.Items);
        var category = await CreateAsync<CategoryResponse>(owner, "/api/categories",
            new CategoryRequest("Coffee", "កាហ្វេ", "Espresso drinks", 1));
        var stations = (await owner.GetFromJsonAsync<CatalogPage<StationResponse>>("/api/stations"))!;
        Assert.Equal(["KITCHEN", "BAR", "DESSERT"], stations.Items.Select(x => x.Code).ToArray());
        var station = await CreateAsync<StationResponse>(owner, "/api/stations",
            new StationRequest("Coffee Bar", "បារកាហ្វេ", "coffee", "CUSTOM", 3));

        var options = new[]
        {
            new ModifierRequest(null, "No sugar", "គ្មានស្ករ", 0m, 0),
            new ModifierRequest(null, "Extra sugar", "ស្ករបន្ថែម", 0.50m, 1)
        };
        var group = await CreateAsync<ModifierGroupResponse>(owner, "/api/modifiers",
            new ModifierGroupRequest("Sugar", "ស្ករ", 1, 1, 0, options));
        Assert.True(group.IsRequired);
        var catalog = new ProductCatalogRequest(category.Id, station.Id, "ឡាតេ", "កាហ្វេទឹកដោះគោ",
            "/images/products/coffee.webp", "FOOD", "DIRECT", 6, 2, true, [group.Id]);
        var create = new CreateProductRequest("LATTE-01", "Iced latte", "Cold coffee", 4.25m, 1.50m, 14, 2, Catalog: catalog);
        var product = await CreateAsync<ProductResponse>(owner, "/api/products", create);
        Assert.Equal("FOOD", product.Catalog.ProductType);
        Assert.Equal("DIRECT", product.Catalog.StockTrackingMode);
        Assert.Equal(catalog.ImageUrl, product.Catalog.ImageUrl);

        var filtered = (await owner.GetFromJsonAsync<CatalogPage<ProductResponse>>(
            $"/api/products/page?search=ឡាតេ&categoryId={category.Id}&stationId={station.Id}&active=true"))!;
        Assert.Equal(product.Id, Assert.Single(filtered.Items).Id);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync("/api/products", create with
        {
            Sku = "INVALID-RECIPE", Catalog = catalog with { StockTrackingMode = "RECIPE" }
        })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync("/api/products", create with
        {
            Sku = "INVALID-ASSOCIATION", Catalog = catalog with { ModifierGroupIds = [group.Id, group.Id] }
        })).StatusCode);

        var legacy = await owner.PutAsJsonAsync($"/api/products/{product.Id}", new UpdateProductRequest(
            "LATTE-01", "Iced latte (updated)", "Cold coffee", 4.50m, null, 14, 2, true));
        Assert.Equal(HttpStatusCode.OK, legacy.StatusCode);
        var updated = (await legacy.Content.ReadFromJsonAsync<ProductResponse>())!;
        Assert.Equal(group.Id, Assert.Single(updated.Catalog.ModifierGroupIds));
        Assert.Equal(catalog.ImageUrl, updated.Catalog.ImageUrl);
        Assert.Equal("FOOD", updated.Catalog.ProductType);
        Assert.Equal(1.50m, updated.CostPrice);

        var variant = await CreateAsync<VariantResponse>(owner, $"/api/variants/{product.Id}",
            new VariantRequest("Large", "ធំ", "large", 5.75m, 1));
        Assert.Equal(5.75m, variant.UnitPrice);
        Assert.Equal("LARGE", variant.Sku);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync($"/api/variants/{product.Id}",
            new VariantRequest("Duplicate", null, "LARGE", 7m, 0))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync($"/api/variants/{product.Id}/{variant.Id}",
            new VariantRequest("Invalid price", null, "LARGE", 7.001m, 0))).StatusCode);
        var variantUpdate = await owner.PutAsJsonAsync($"/api/variants/{product.Id}/{variant.Id}",
            new VariantRequest("Large", "ធំ", "LARGE", 6m, 1));
        Assert.Equal(HttpStatusCode.OK, variantUpdate.StatusCode);
        Assert.Equal(6m, (await variantUpdate.Content.ReadFromJsonAsync<VariantResponse>())!.UnitPrice);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/variants/{product.Id}/{variant.Id}")).StatusCode);

        Assert.Equal(HttpStatusCode.Conflict, (await owner.DeleteAsync($"/api/categories/{category.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.DeleteAsync($"/api/modifiers/{group.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.DeleteAsync($"/api/stations/{station.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.DeleteAsync($"/api/products/{product.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await owner.PostAsJsonAsync("/api/inventory/adjustments",
            new { requestKey = Guid.NewGuid(), productId = product.Id, kind = "ADJUSTMENT", quantityChange = -14, reason = "Removed prior to retirement" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/products/{product.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await owner.GetAsync($"/api/variants/{product.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/categories/{category.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/modifiers/{group.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/stations/{station.Id}")).StatusCode);
    }

    [PostgresFact]
    public async Task Modifier_updates_preserve_option_identity_and_validate_selections()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var small = new ModifierRequest(null, "Small", "តូច", 0m, 0);
        var large = new ModifierRequest(null, "Large", "ធំ", 1.00m, 1);
        var request = new ModifierGroupRequest("Size", "ទំហំ", 0, 2, 0, [small, large]);
        var group = await CreateAsync<ModifierGroupResponse>(owner, "/api/modifiers", request);
        Assert.False(group.IsRequired);

        var invalid = request with { MinSelections = 1, Options = [small, large with { IsActive = false }] };
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync($"/api/modifiers/{group.Id}", invalid)).StatusCode);

        var smallId = group.Options[0].Id;
        var update = request with { MinSelections = 1, MaxSelections = 1,
            Options = [small with { Id = smallId, Name = "Regular", AdditionalPrice = 0.25m }] };
        var response = await owner.PutAsJsonAsync($"/api/modifiers/{group.Id}", update);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = (await response.Content.ReadFromJsonAsync<ModifierGroupResponse>())!;
        Assert.True(result.IsRequired);
        var option = Assert.Single(result.Options);
        Assert.Equal(smallId, option.Id);
        Assert.Equal(0.25m, option.AdditionalPrice);
        var other = await CreateAsync<ModifierGroupResponse>(owner, "/api/modifiers",
            new ModifierGroupRequest("Ice", null, 0, 1, 0, [small]));
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync($"/api/modifiers/{other.Id}",
            update with { Name = other.Name })).StatusCode);
    }

    [PostgresFact]
    public async Task Live_catalog_permissions_and_station_assignments_are_independent()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var grants = new[] { "category.view", "category.create", "variant.view", "product.view", "station.view" };
        var role = await CreateAsync<RoleSummary>(owner, "/api/roles", new RoleRequest("Catalog operator", grants));
        var password = NewPassword();
        var employee = await CreateAsync<EmployeeResponse>(owner, "/api/employees",
            new EmployeeCreateRequest("catalog-operator", "catalog@example.test", password, role.Code, []));
        using var staff = await LoginAsync(employee.Username, password);
        var category = await CreateAsync<CategoryResponse>(staff, "/api/categories",
            new CategoryRequest("Drinks", null, null, 0));

        Assert.Equal(HttpStatusCode.Forbidden, (await staff.DeleteAsync($"/api/categories/{category.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/modifiers")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.PostAsJsonAsync("/api/variants/1",
            new VariantRequest("Small", null, "S", 1m, 0))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/stations/1/employees")).StatusCode);
        using var page = JsonDocument.Parse(await staff.GetStringAsync("/api/products/page"));
        Assert.False(Assert.Single(page.RootElement.GetProperty("items").EnumerateArray()).TryGetProperty("costPrice", out _));

        Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync($"/api/roles/{role.Code}",
            new RoleRequest("Catalog operator", [..grants, "station.assign"]))).StatusCode);
        var assign = await staff.PutAsJsonAsync("/api/stations/1/employees", new StationAssignmentRequest([employee.Id]));
        Assert.Equal(HttpStatusCode.OK, assign.StatusCode);
        Assert.Equal(employee.Id, Assert.Single((await assign.Content.ReadFromJsonAsync<StationAssignments>())!.EmployeeIds));
        var other = (await owner.GetFromJsonAsync<StationAssignments>("/api/stations/2/employees"))!;
        Assert.Empty(other.EmployeeIds);
        Assert.Equal(HttpStatusCode.BadRequest, (await staff.PutAsJsonAsync("/api/stations/1/employees",
            new StationAssignmentRequest([employee.Id, employee.Id]))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync($"/api/roles/{role.Code}",
            new RoleRequest("Catalog operator", grants))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/stations/1/employees")).StatusCode);
    }

    [PostgresFact]
    public async Task Delete_cannot_race_with_attaching_a_category()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var category = await CreateAsync<CategoryResponse>(owner, "/api/categories",
            new CategoryRequest("Concurrent category", null, null, 0));
        var configuration = new ProductCatalogRequest(category.Id, null, null, null, null, "OTHER", "NONE", null, 0, false, []);
        var actions = await Task.WhenAll(owner.DeleteAsync($"/api/categories/{category.Id}"),
            owner.PostAsJsonAsync("/api/products", new CreateProductRequest("CONCURRENT", "Concurrent item", null,
                1m, null, 0, 0, Catalog: configuration)));
        if (actions[0].StatusCode == HttpStatusCode.NoContent)
            Assert.Equal(HttpStatusCode.BadRequest, actions[1].StatusCode);
        else
        {
            Assert.Equal(HttpStatusCode.Conflict, actions[0].StatusCode);
            Assert.Equal(HttpStatusCode.Created, actions[1].StatusCode);
        }
    }

    private static async Task<T> CreateAsync<T>(HttpClient user, string path, object request)
    {
        var response = await user.PostAsJsonAsync(path, request);
        Assert.True(response.StatusCode == HttpStatusCode.Created,
            $"POST {path} returned {(int)response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
        return (await response.Content.ReadFromJsonAsync<T>())!;
    }
}
