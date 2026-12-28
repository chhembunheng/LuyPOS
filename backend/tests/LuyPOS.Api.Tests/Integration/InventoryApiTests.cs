using System.Net;
using System.Net.Http.Json;
using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Inventory.Application;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using Npgsql;

namespace LuyPOS.Api.Tests.Integration;

public sealed partial class RestaurantApiTests
{
    [PostgresFact]
    public async Task Direct_stock_adjustments_are_attributed_retry_safe_and_respect_guest_reservations()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var product = await CreateAsync<ProductResponse>(owner, "/api/products", DirectStockRequest("RESERVE7", 5, 3));
        var (table, _) = await CreateTableAsync(owner, "STOCK7");
        using var guest = GuestClient(await JoinAsync((await OpenAsync(owner, table.Id)).OrderingToken));
        var order = await SubmitItemsAsync(guest, new CartLineRequest(product.Id, null, 2, [], null));

        var (reader, _) = await FulfillmentEmployeeAsync(owner, "stock-reader", ["inventory.view"]);
        using (reader)
        {
            var list = (await reader.GetFromJsonAsync<StockPage>("/api/inventory?search=RESERVE7"))!;
            var item = Assert.Single(list.Items);
            Assert.Equal(2, item.Reserved);
            Assert.Equal(3, item.Available);
            Assert.Null(item.UnitCost);
            Assert.Null(list.TrackedValue);
            Assert.Equal(HttpStatusCode.Forbidden, (await reader.PostAsJsonAsync("/api/inventory/adjustments",
                new StockChangeRequest(Guid.NewGuid(), product.Id, "ADJUSTMENT", 1, "Count"))).StatusCode);
        }
        const string path = "/api/inventory/adjustments";
        var request = new StockChangeRequest(Guid.NewGuid(), product.Id, "DAMAGE", -2, "Broken bottles");
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync(path, request with { QuantityChange = -4 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync(path, request with { QuantityChange = 1 })).StatusCode);

        var first = await Task.WhenAll(owner.PostAsJsonAsync(path, request), owner.PostAsJsonAsync(path, request));
        Assert.Single(first, response => response.StatusCode == HttpStatusCode.Created);
        Assert.Single(first, response => response.StatusCode == HttpStatusCode.OK);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync(path, request with { Reason = "Different request" })).StatusCode);
        var low = (await owner.GetFromJsonAsync<StockPage>("/api/inventory?lowStock=true&search=RESERVE7"))!;
        Assert.True(Assert.Single(low.Items).LowStock);
        Assert.Equal(3, Assert.Single(low.Items).QuantityOnHand);
        Assert.Equal(6m, low.TrackedValue);

        Assert.Equal(HttpStatusCode.Conflict, (await owner.PutAsJsonAsync($"/api/products/{product.Id}", new UpdateProductRequest(
            product.Sku, product.Name, null, product.UnitPrice, null, 7, product.ReorderLevel, true))).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.DeleteAsync($"/api/products/{product.Id}")).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsync($"/api/orders/{order.Id}/confirm", null)).StatusCode);
        var cancel = await owner.PostAsJsonAsync($"/api/orders/{order.Id}/cancel", new RejectOrderRequest("Cancelled before preparation"));
        Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        var history = (await owner.GetFromJsonAsync<InventoryPage<MovementView>>($"/api/inventory/movements?productId={product.Id}"))!;
        Assert.Equal(["RETURN", "SALE", "DAMAGE", "OPENING"], history.Items.Select(x => x.Kind).ToArray());
        Assert.Equal([3, 1, 3, 5], history.Items.Select(x => x.BalanceAfter).ToArray());
        Assert.All(history.Items, x => Assert.Equal(Owner, x.Employee));
        Assert.Equal(order.Id, history.Items[0].OrderId);
    }

    [PostgresFact]
    public async Task Purchase_receipts_and_order_confirmation_share_one_balance_without_duplicate_receiving()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var product = await CreateAsync<ProductResponse>(owner, "/api/products", DirectStockRequest("RECEIVE7", 2, 2));
        var supplier = await CreateAsync<SupplierView>(owner, "/api/suppliers",
            new SupplierRequest("local-7", "Local deliveries", null, null, "012345678", null));
        var request = new PurchaseRequest(Guid.NewGuid(), supplier.Id, "DO-7", new DateOnly(2026, 1, 10), "Delivery",
            [new PurchaseLineRequest(product.Id, 3, 4m)]);
        var draft = await CreateAsync<PurchaseView>(owner, "/api/purchases", request);
        var replay = await owner.PostAsJsonAsync("/api/purchases", request);
        Assert.Equal(draft.Id, (await replay.Content.ReadFromJsonAsync<PurchaseView>())!.Id);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync("/api/purchases", request with { RequestKey = Guid.NewGuid() })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.DeleteAsync($"/api/suppliers/{supplier.Id}")).StatusCode);
        Assert.Equal(2, (await owner.GetFromJsonAsync<ProductResponse>($"/api/products/{product.Id}"))!.QuantityOnHand);

        var editedResponse = await owner.PutAsJsonAsync($"/api/purchases/{draft.Id}", request with
        {
            Revision = draft.Revision, Items = [new PurchaseLineRequest(product.Id, 4, 4m)]
        });
        Assert.Equal(HttpStatusCode.OK, editedResponse.StatusCode);
        var edited = (await editedResponse.Content.ReadFromJsonAsync<PurchaseView>())!;
        Assert.Equal(16m, edited.Total);
        var receivePath = $"/api/purchases/{draft.Id}/receive";
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync(receivePath, new PurchaseActionRequest(draft.Revision))).StatusCode);

        var (table, _) = await CreateTableAsync(owner, "STOCKRACE7");
        using var guest = GuestClient(await JoinAsync((await OpenAsync(owner, table.Id)).OrderingToken));
        var order = await SubmitItemsAsync(guest, new CartLineRequest(product.Id, null, 1, [], null));
        var attempts = await Task.WhenAll(owner.PostAsJsonAsync(receivePath, new PurchaseActionRequest(edited.Revision)),
            owner.PostAsync($"/api/orders/{order.Id}/confirm", null),
            owner.PostAsJsonAsync(receivePath, new PurchaseActionRequest(edited.Revision)));
        Assert.All(attempts, x => Assert.Equal(HttpStatusCode.OK, x.StatusCode));
        var receipt = (await owner.GetFromJsonAsync<PurchaseView>($"/api/purchases/{draft.Id}"))!;
        Assert.Equal("RECEIVED", receipt.Status);
        Assert.NotNull(receipt.ReceivedByUserId);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync($"/api/purchases/{draft.Id}/cancel",
            new PurchaseActionRequest(receipt.Revision, "Already received"))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/suppliers/{supplier.Id}")).StatusCode);
        Assert.Equal("Local deliveries", receipt.SupplierName);

        var balance = (await owner.GetFromJsonAsync<ProductResponse>($"/api/products/{product.Id}"))!;
        Assert.Equal(5, balance.QuantityOnHand);
        Assert.Contains(balance.CostPrice!.Value, new[] { 3.33m, 3.60m });
        var history = (await owner.GetFromJsonAsync<InventoryPage<MovementView>>($"/api/inventory/movements?productId={product.Id}"))!;
        var entry = Assert.Single(history.Items, x => x.Kind == "PURCHASE");
        Assert.Equal(receipt.Id, entry.PurchaseId);
        Assert.Equal(4, entry.QuantityChange);
        Assert.Single(history.Items, x => x.Kind == "SALE");
        Assert.Equal(5, history.Items.Sum(x => x.QuantityChange));
    }

    [PostgresFact]
    public async Task Purchasing_and_finance_permissions_can_be_enabled_by_the_owner_in_production()
    {
        var prod = databaseName + "_stock_prod";
        await RunAdminAsync($"""CREATE DATABASE "{prod}" """);
        try
        {
            var connection = new NpgsqlConnectionStringBuilder(adminConnection) { Database = prod };
            await using var application = Program.BuildApplication([
                "--environment=Production", "--Database:MigrateOnStartup=true", "--urls=http://127.0.0.1:0",
                "--Logging:LogLevel:Default=Warning", $"--ConnectionStrings:DefaultConnection={connection.ConnectionString}",
                $"--AppSettings:JwtSecretKey={NewPassword()}", $"--Bootstrap:Owner:Username={Owner}",
                "--Bootstrap:Owner:Email=owner-stock-prod@example.test", $"--Bootstrap:Owner:Password={OwnerPassword}"
            ]);
            await Program.InitializeAsync(application);
            await application.StartAsync();
            using var owner = new HttpClient { BaseAddress = new Uri(application.Urls.Single()) };
            var login = await owner.PostAsJsonAsync("/api/auth/login", new { username = Owner, password = OwnerPassword });
            Assert.Equal(HttpStatusCode.OK, login.StatusCode);
            var access = (await login.Content.ReadFromJsonAsync<UserLoginRespone>())!;
            owner.DefaultRequestHeaders.Authorization = new("Bearer", access.Token);
            Assert.Equal(HttpStatusCode.Forbidden, (await owner.GetAsync("/api/purchases")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await owner.GetAsync("/api/suppliers")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await owner.GetAsync("/api/shifts")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await owner.GetAsync("/api/reports/excel")).StatusCode);
            var catalog = (await owner.GetFromJsonAsync<CapabilityNode[]>("/api/roles/catalog"))!;
            foreach (var permission in new[] { "purchase.view", "shift.view", "report.export", "menu.view", "menu.update" })
            {
                var action = Assert.Single(Nodes(catalog), x => x.Permission == permission);
                Assert.False(action.IsEnabled);
                Assert.True(action.CanEnable);
            }
            var menuOrder = new MenuManagementRequest(Nodes(catalog).Select(node => node.Id).ToArray(), []);
            Assert.Equal(HttpStatusCode.Forbidden, (await owner.PutAsJsonAsync("/api/workspace/menu", menuOrder)).StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync("/api/roles/catalog/enable",
                new EnableCapabilitiesRequest(["payment.khqr"]))).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await owner.PostAsJsonAsync("/api/roles/catalog/enable",
                new EnableCapabilitiesRequest(["supplier.view", "purchase.view", "shift.view", "report.export", "menu.view", "menu.update"]))).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync("/api/purchases")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync("/api/suppliers")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync("/api/shifts")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync("/api/reports/excel")).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await owner.PutAsJsonAsync("/api/workspace/menu", menuOrder)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await owner.PostAsJsonAsync("/api/suppliers",
                new SupplierRequest("X7", "Supplier", null, null, null, null))).StatusCode);
            await application.StopAsync();
        }
        finally { await RunAdminAsync($"""DROP DATABASE IF EXISTS "{prod}" """); }
    }

    private static IEnumerable<CapabilityNode> Nodes(CapabilityNode[] nodes) =>
        nodes.SelectMany(x => Nodes(x.Children).Prepend(x));

    private static CreateProductRequest DirectStockRequest(string sku, int quantity, int reorderLevel) =>
        new(sku, sku, null, 4.50m, 2m, quantity, reorderLevel, Catalog:
            new ProductCatalogRequest(null, 2, null, null, null, "DRINK", "DIRECT", 4, 0, false, []));
}

