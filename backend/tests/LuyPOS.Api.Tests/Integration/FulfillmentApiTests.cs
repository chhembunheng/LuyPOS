using System.Net;
using System.Net.Http.Json;
using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Modules.ServiceDesk.Application;
using Npgsql;

namespace LuyPOS.Api.Tests.Integration;

public sealed partial class RestaurantApiTests
{
    [PostgresFact]
    public async Task Confirmation_deducts_direct_stock_once_and_station_permissions_scope_each_item()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (table, _) = await CreateTableAsync(owner, "FULFILL1");
        using var guest = GuestClient(await JoinAsync((await OpenAsync(owner, table.Id)).OrderingToken));
        var kitchenProduct = await RoutedProductAsync(owner, "NOODLES", 1, 0, "NONE");
        var barProduct = await RoutedProductAsync(owner, "BOTTLE5", 2, 3, "DIRECT");
        var order = await SubmitItemsAsync(guest, new(kitchenProduct.Id, null, 1, [], "No salt"), new(barProduct.Id, null, 2, [], null));

        var attempts = await Task.WhenAll(owner.PostAsync($"/api/orders/{order.Id}/confirm", null), owner.PostAsync($"/api/orders/{order.Id}/confirm", null));
        Assert.All(attempts, response => Assert.Equal(HttpStatusCode.OK, response.StatusCode));
        Assert.Equal(1, (await owner.GetFromJsonAsync<ProductResponse>($"/api/products/{barProduct.Id}"))!.QuantityOnHand);
        await using (var connection = new NpgsqlConnection(new NpgsqlConnectionStringBuilder(adminConnection) { Database = databaseName }.ConnectionString))
        {
            await connection.OpenAsync();
            await using var command = new NpgsqlCommand("SELECT sum(quantity_change) FROM order_stock_movements WHERE order_id = @id", connection);
            command.Parameters.AddWithValue("id", order.Id);
            Assert.Equal(-2L, await command.ExecuteScalarAsync());
        }

        var (cook, cookId) = await FulfillmentEmployeeAsync(owner, "cook", ["kitchen.view", "kitchen.prepare", "kitchen.ready"]);
        using (cook)
        {
            var empty = (await cook.GetFromJsonAsync<PreparationQueue>("/api/preparation/kitchen"))!;
            Assert.Empty(empty.Items);
            Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync("/api/stations/1/employees", new StationAssignmentRequest([cookId]))).StatusCode);
            var queue = (await cook.GetFromJsonAsync<PreparationQueue>("/api/preparation/kitchen"))!;
            var line = Assert.Single(queue.Items);
            Assert.Equal("NOODLES", line.Name);
            Assert.Equal("No salt", line.Notes);
            Assert.Equal(HttpStatusCode.Forbidden, (await cook.GetAsync("/api/preparation/bar")).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await cook.PostAsync($"/api/preparation/kitchen/stations/1/items/{line.Id}/prepare", null)).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await cook.PostAsync($"/api/preparation/kitchen/stations/1/orders/{order.Id}/ready", null)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await cook.GetAsync($"/api/orders/{order.Id}")).StatusCode);
        }

        var active = (await owner.GetFromJsonAsync<OrderSummary>($"/api/orders/{order.Id}"))!;
        Assert.Equal("PREPARING", active.Status);
        var bar = Assert.Single((await owner.GetFromJsonAsync<PreparationQueue>("/api/preparation/bar"))!.Items);
        Assert.Equal("BOTTLE5", bar.Name);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.PostAsync($"/api/preparation/bar/stations/2/items/{bar.Id}/ready", null)).StatusCode);
        var ready = (await owner.GetFromJsonAsync<QueueItem[]>("/api/orders/ready"))!;
        Assert.Equal(2, ready.Length);
        foreach (var line in ready)
            Assert.Equal(HttpStatusCode.NoContent, (await owner.PostAsync($"/api/orders/{order.Id}/items/{line.Id}/serve", null)).StatusCode);
        Assert.Equal("SERVED", Assert.Single((await guest.GetFromJsonAsync<OrderPage>("/api/guest/orders"))!.Items).Status);
        Assert.Contains((await owner.GetFromJsonAsync<OrderHistoryEntry[]>($"/api/orders/{order.Id}/history"))!,
            x => x.Status == "SERVED" && x.EmployeeId.HasValue);
    }

    [PostgresFact]
    public async Task Cancellation_only_returns_unprepared_stock_and_preserves_original_line_amounts()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (table, _) = await CreateTableAsync(owner, "FULFILL2");
        using var guest = GuestClient(await JoinAsync((await OpenAsync(owner, table.Id)).OrderingToken));
        var product = await RoutedProductAsync(owner, "DIRECT5", 2, 6, "DIRECT");
        var order = await SubmitItemsAsync(guest, new(product.Id, null, 1, [], "First"), new(product.Id, null, 1, [], "Second"));
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsync($"/api/orders/{order.Id}/confirm", null)).StatusCode);
        Assert.Equal(4, (await owner.GetFromJsonAsync<ProductResponse>($"/api/products/{product.Id}"))!.QuantityOnHand);
        var first = order.Items[0];
        var second = order.Items[1];
        var cancel = $"/api/orders/{order.Id}/items/{first.Id}/cancel";
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync(cancel, new RejectOrderRequest("Cancelled before preparation"))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync(cancel, new RejectOrderRequest("Retry"))).StatusCode);
        Assert.Equal(5, (await owner.GetFromJsonAsync<ProductResponse>($"/api/products/{product.Id}"))!.QuantityOnHand);
        Assert.Equal(2.50m, (await guest.GetFromJsonAsync<SharedBill>("/api/guest/bill"))!.Amounts.Total);

        Assert.Equal(HttpStatusCode.NoContent, (await owner.PostAsync($"/api/preparation/bar/stations/2/items/{second.Id}/prepare", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync($"/api/orders/{order.Id}/cancel", new RejectOrderRequest("Prepared waste"))).StatusCode);
        Assert.Equal(5, (await owner.GetFromJsonAsync<ProductResponse>($"/api/products/{product.Id}"))!.QuantityOnHand);
        Assert.Equal(0m, (await guest.GetFromJsonAsync<SharedBill>("/api/guest/bill"))!.Amounts.Total);
        var result = Assert.Single((await guest.GetFromJsonAsync<OrderPage>("/api/guest/orders"))!.Items);
        Assert.Equal("CANCELLED", result.Status);
        Assert.All(result.Items, line => Assert.Equal(2.50m, line.LineTotal));

        var pending = await SubmitItemsAsync(guest, new(product.Id, null, 1, [], "Third"), new(product.Id, null, 1, [], "Fourth"));
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync($"/api/orders/{pending.Id}/items/{pending.Items[0].Id}/cancel",
            new RejectOrderRequest("Guest changed their mind"))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync($"/api/orders/{pending.Id}/reject",
            new RejectOrderRequest("Restaurant closed"))).StatusCode);
        var rejected = (await owner.GetFromJsonAsync<OrderSummary>($"/api/orders/{pending.Id}"))!;
        Assert.Equal("CANCELLED", rejected.Items[0].Status);
        Assert.Equal("REJECTED", rejected.Items[1].Status);
        Assert.Equal(5, (await owner.GetFromJsonAsync<ProductResponse>($"/api/products/{product.Id}"))!.QuantityOnHand);
    }

    [PostgresFact]
    public async Task Service_requests_deduplicate_and_track_the_employee_who_handles_them()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (table, _) = await CreateTableAsync(owner, "FULFILL3");
        var opened = await OpenAsync(owner, table.Id);
        using var guestOne = GuestClient(await JoinAsync(opened.OrderingToken));
        using var guestTwo = GuestClient(await JoinAsync(opened.OrderingToken));
        var receipt = await CreateAsync<ServiceReceipt>(guestOne, "/api/guest/service-requests", new CreateServiceRequest("WATER", "Still, please"));
        Assert.False(receipt.AlreadyRequested);
        var reused = await guestTwo.PostAsJsonAsync("/api/guest/service-requests", new CreateServiceRequest("WATER", null));
        Assert.Equal(HttpStatusCode.OK, reused.StatusCode);
        Assert.True((await reused.Content.ReadFromJsonAsync<ServiceReceipt>())!.AlreadyRequested);
        Assert.Empty((await guestTwo.GetFromJsonAsync<ServiceView[]>("/api/guest/service-requests"))!);

        var (server, _) = await FulfillmentEmployeeAsync(owner, "server-five", ["service.view", "service.acknowledge", "service.complete"]);
        using (server)
        {
            var entry = Assert.Single((await server.GetFromJsonAsync<ServiceView[]>("/api/service-requests"))!);
            Assert.Equal(HttpStatusCode.Forbidden, (await server.PostAsync($"/api/service-requests/{entry.Id}/complete", null)).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await server.PostAsync($"/api/service-requests/{entry.Id}/acknowledge", null)).StatusCode);
            var acknowledged = Assert.Single((await owner.GetFromJsonAsync<ServiceView[]>("/api/service-requests"))!);
            Assert.Equal("server-five", acknowledged.AcknowledgedBy);
            Assert.Equal(HttpStatusCode.NoContent, (await server.PostAsync($"/api/service-requests/{entry.Id}/complete", null)).StatusCode);
            Assert.Equal("COMPLETED", Assert.Single((await guestOne.GetFromJsonAsync<ServiceView[]>("/api/guest/service-requests"))!).Status);
        }
    }

    private async Task<(HttpClient Client, long Id)> FulfillmentEmployeeAsync(HttpClient owner, string name, string[] grants)
    {
        var role = await CreateAsync<RoleSummary>(owner, "/api/roles", new RoleRequest(name + " access", grants));
        var password = NewPassword();
        var employee = await CreateAsync<EmployeeResponse>(owner, "/api/employees",
            new EmployeeCreateRequest(name, name + "@example.test", password, role.Code, []));
        return (await LoginAsync(employee.Username, password), employee.Id);
    }

    private static Task<ProductResponse> RoutedProductAsync(HttpClient owner, string name, long stationId, int quantity, string stock) =>
        CreateAsync<ProductResponse>(owner, "/api/products", new CreateProductRequest(name, name, null, 2.50m, 1m, quantity, 0,
            Catalog: new ProductCatalogRequest(null, stationId, null, null, null, "FOOD", stock, 10, 0, false, [])));

    private static async Task<OrderSummary> SubmitItemsAsync(HttpClient guest, params CartLineRequest[] items)
    {
        var quote = await OrderQuoteAsync(guest, items);
        return await CreateAsync<OrderSummary>(guest, "/api/guest/orders", new SubmitOrderRequest(Guid.NewGuid(), quote.Version, items));
    }
}
