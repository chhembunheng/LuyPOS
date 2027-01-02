using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Modules.Ordering.Domain;
using LuyPOS.Api.Modules.RestaurantSettings.Application;

namespace LuyPOS.Api.Tests.Integration;

public sealed partial class RestaurantApiTests
{
    [PostgresFact]
    public async Task Printed_table_qr_opens_only_on_valid_order_and_joins_concurrent_guests()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (table, token) = await CreateTableAsync(owner, "QR-MVP");
        var path = $"/api/guest/tables/{token}";
        var product = await RoutedProductAsync(owner, "QR-MVP-ITEM", 1, 5, "DIRECT");
        var settings = (await owner.GetFromJsonAsync<SettingsRequest>("/api/settings"))!;
        Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync("/api/settings", settings with
        {
            AutoConfirmOrders = true
        })).StatusCode);
        var line = new CartLineRequest(product.Id, null, 1, [], null);
        var context = (await client.GetFromJsonAsync<GuestOrderingContext>(path + "/ordering"))!;
        Assert.Equal(Guid.Empty, context.CartKey);
        Assert.Equal(product.Id, (await client.GetFromJsonAsync<MenuProduct>(path + $"/menu/products/{product.Id}"))!.Product.Id);
        var quoteResult = await client.PostAsJsonAsync(path + "/orders/quote", new QuoteRequest([line]));
        Assert.Equal(HttpStatusCode.OK, quoteResult.StatusCode);
        var quote = (await quoteResult.Content.ReadFromJsonAsync<CartQuote>())!;
        var first = new PublicOrderRequest(Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
            new SubmitOrderRequest(Guid.NewGuid(), quote.Version, [line]));
        var invalid = first with { Order = first.Order with { QuoteVersion = new string('0', 64) } };
        Assert.Equal(HttpStatusCode.Conflict, (await client.PostAsJsonAsync(path + "/orders", invalid)).StatusCode);
        Assert.Equal("AVAILABLE", (await owner.GetFromJsonAsync<TableResponse>($"/api/tables/{table.Id}"))!.State);
        var second = first with
        {
            Credential = Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
            Order = first.Order with { IdempotencyKey = Guid.NewGuid() }
        };
        var submissions = await Task.WhenAll(client.PostAsJsonAsync(path + "/orders", first),
            client.PostAsJsonAsync(path + "/orders", second));
        Assert.All(submissions, result => Assert.Equal(HttpStatusCode.Created, result.StatusCode));
        var admitted = (await submissions[0].Content.ReadFromJsonAsync<PublicOrderSubmission>())!;
        Assert.Equal("CONFIRMED", admitted.Order.Status);
        var occupied = (await owner.GetFromJsonAsync<TableResponse>($"/api/tables/{table.Id}"))!;
        Assert.Equal("OCCUPIED", occupied.State);
        Assert.Equal(2, occupied.Session!.GuestCount);
        Assert.Equal(3, (await owner.GetFromJsonAsync<ProductResponse>($"/api/products/{product.Id}"))!.QuantityOnHand);
        var replay = await client.PostAsJsonAsync(path + "/orders", first);
        Assert.Equal(HttpStatusCode.OK, replay.StatusCode);
        Assert.Equal(admitted.Order.Id, (await replay.Content.ReadFromJsonAsync<PublicOrderSubmission>())!.Order.Id);
        using var guest = GuestClient(new GuestJoinResponse(admitted.Credential, admitted.Session));
        Assert.Equal(2, (await guest.GetFromJsonAsync<SharedBill>("/api/guest/bill"))!.OrderCount);
        Assert.NotEqual(Guid.Empty, (await guest.GetFromJsonAsync<GuestOrderingContext>(path + "/ordering"))!.CartKey);
        Assert.Single((await guest.GetFromJsonAsync<OrderPage>("/api/guest/orders"))!.Items);
    }

    [PostgresFact]
    public async Task Guest_menu_quotes_selected_options_and_preserves_order_snapshots_on_replay()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (table, _) = await CreateTableAsync(owner, "ORDER1");
        var opened = await OpenAsync(owner, table.Id);
        using var guest = GuestClient(await JoinAsync(opened.OrderingToken));
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/guest/menu")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await owner.GetAsync("/api/guest/menu")).StatusCode);

        var settings = (await owner.GetFromJsonAsync<SettingsRequest>("/api/settings"))!;
        Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync("/api/settings", settings with
        {
            TaxPercent = 10m, ServiceChargePercent = 5m, AutoConfirmOrders = true
        })).StatusCode);

        var category = await CreateAsync<CategoryResponse>(owner, "/api/categories", new CategoryRequest("Coffee", "កាហ្វេ", null, 0));
        var modifier = await CreateAsync<ModifierGroupResponse>(owner, "/api/modifiers", new ModifierGroupRequest("Ice", "ទឹកកក", 1, 1, 0,
            [new ModifierRequest(null, "Extra ice", "ទឹកកកបន្ថែម", 1.25m, 0)]));
        var product = await GuestProductAsync(owner, "ICED", 5m, category.Id, [modifier.Id]);
        var variant = await CreateAsync<VariantResponse>(owner, $"/api/variants/{product.Id}", new VariantRequest("Large", "ធំ", "L", 7.25m, 0));
        var menuBody = await guest.GetStringAsync($"/api/guest/menu?search=កាហ្វេ&categoryId={category.Id}");
        var menu = JsonSerializer.Deserialize<RestaurantMenu>(menuBody, new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
        Assert.NotEqual(Guid.Empty, menu.CartKey);
        Assert.Equal(product.Id, Assert.Single(menu.Products).Id);
        Assert.DoesNotContain("costPrice", menuBody);
        var details = (await guest.GetFromJsonAsync<MenuProduct>($"/api/guest/menu/products/{product.Id}"))!;
        Assert.Equal(variant.Id, Assert.Single(details.Variants).Id);
        Assert.Equal(1, Assert.Single(details.Groups).MinSelections);

        var line = new CartLineRequest(product.Id, variant.Id, 2, [modifier.Options[0].Id], "Serve separately");
        Assert.Equal(HttpStatusCode.BadRequest, (await guest.PostAsJsonAsync("/api/guest/orders/quote",
            new QuoteRequest([line with { ModifierIds = [] }]))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await guest.PostAsJsonAsync("/api/guest/orders/quote",
            new { items = new[] { new { productId = product.Id, quantity = 2, modifierIds = new long[0], unitPrice = 0 } } })).StatusCode);

        var quote = await OrderQuoteAsync(guest, line);
        Assert.Equal(new OrderAmounts(17m, 1.70m, 0.85m, 19.55m), quote.Amounts);
        var request = new SubmitOrderRequest(Guid.NewGuid(), quote.Version, [line]);
        var placed = await CreateAsync<OrderSummary>(guest, "/api/guest/orders", request);
        Assert.Equal("CONFIRMED", placed.Status);
        Assert.Equal("Serve separately", Assert.Single(placed.Items).Instructions);
        Assert.Equal("Large", placed.Items[0].VariantName);

        Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync($"/api/variants/{product.Id}/{variant.Id}",
            new VariantRequest("Extra large", null, "L", 12m, 0))).StatusCode);
        var draft = (await guest.GetFromJsonAsync<ReorderDraft>($"/api/guest/orders/{placed.Id}/again"))!;
        Assert.Equal(product.Id, Assert.Single(draft.Items).ProductId);
        Assert.Equal(variant.Id, draft.Items[0].VariantId);
        Assert.Equal(line.ModifierIds, draft.Items[0].ModifierIds);
        Assert.Equal(line.Instructions, draft.Items[0].Instructions);
        Assert.Equal("Extra large", Assert.Single(draft.Quote.Items).VariantName);
        Assert.True(draft.Quote.Amounts.Total > quote.Amounts.Total);
        using var otherGuest = GuestClient(await JoinAsync(opened.OrderingToken));
        Assert.Equal(HttpStatusCode.NotFound, (await otherGuest.GetAsync($"/api/guest/orders/{placed.Id}/again")).StatusCode);
        var favorites = (await owner.GetFromJsonAsync<RestaurantMenu>($"/api/pos/sessions/{opened.Session.Id}/menu?favoriteIds={product.Id}"))!;
        Assert.Equal(product.Id, Assert.Single(favorites.Products).Id);
        var retried = await guest.PostAsJsonAsync("/api/guest/orders", request);
        Assert.Equal(HttpStatusCode.OK, retried.StatusCode);
        var replay = (await retried.Content.ReadFromJsonAsync<OrderSummary>())!;
        Assert.Equal(placed.Id, replay.Id);
        Assert.Equal(19.55m, replay.Amounts.Total);
        Assert.Equal("Large", replay.Items[0].VariantName);
        Assert.Equal(HttpStatusCode.Conflict, (await guest.PostAsJsonAsync("/api/guest/orders",
            request with { Items = [line with { Quantity = 3 }] })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await guest.PostAsJsonAsync("/api/guest/orders",
            request with { IdempotencyKey = Guid.NewGuid() })).StatusCode);
        Assert.Single((await guest.GetFromJsonAsync<OrderPage>("/api/guest/orders"))!.Items);
        Assert.DoesNotContain("unitCost", await guest.GetStringAsync("/api/guest/orders"));
    }

    [PostgresFact]
    public async Task Shared_bill_keeps_guest_orders_private_and_concurrent_submissions_cannot_oversell()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (table, _) = await CreateTableAsync(owner, "ORDER2");
        var opened = await OpenAsync(owner, table.Id);
        using var first = GuestClient(await JoinAsync(opened.OrderingToken));
        using var second = GuestClient(await JoinAsync(opened.OrderingToken));
        Assert.NotEqual((await first.GetFromJsonAsync<GuestOrderingContext>("/api/guest/ordering"))!.CartKey,
            (await second.GetFromJsonAsync<GuestOrderingContext>("/api/guest/ordering"))!.CartKey);

        var product = await GuestProductAsync(owner, "BOTTLE", 3m, null, [], "DIRECT", 1);
        var line = new CartLineRequest(product.Id, null, 1, [], null);
        var quote1 = await OrderQuoteAsync(first, line);
        var quote2 = await OrderQuoteAsync(second, line);
        var requests = new[] { new SubmitOrderRequest(Guid.NewGuid(), quote1.Version, [line]),
            new SubmitOrderRequest(Guid.NewGuid(), quote2.Version, [line]) };
        var parallel = await Task.WhenAll(first.PostAsJsonAsync("/api/guest/orders", requests[0]),
            second.PostAsJsonAsync("/api/guest/orders", requests[1]));
        var created = Assert.Single(parallel, x => x.StatusCode == HttpStatusCode.Created);
        Assert.Single(parallel, x => x.StatusCode == HttpStatusCode.Conflict);
        var order = (await created.Content.ReadFromJsonAsync<OrderSummary>())!;
        Assert.Equal("PENDING", order.Status);
        var otherGuest = parallel[0] == created ? second : first;
        Assert.Empty((await otherGuest.GetFromJsonAsync<OrderPage>("/api/guest/orders"))!.Items);

        var bill = (await otherGuest.GetFromJsonAsync<SharedBill>("/api/guest/bill"))!;
        Assert.Equal(3m, bill.Amounts.Total);
        Assert.Equal(1, bill.OrderCount);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync($"/api/table-sessions/{opened.Session.Id}/close",
            new CloseSessionRequest())).StatusCode);

        var viewer = await CreateAsync<RoleSummary>(owner, "/api/roles", new RoleRequest("Order reader", ["order.view"]));
        var password = NewPassword();
        var employee = await CreateAsync<EmployeeResponse>(owner, "/api/employees",
            new EmployeeCreateRequest("order-reader", "order-reader@example.test", password, viewer.Code, []));
        using var staff = await LoginAsync(employee.Username, password);
        Assert.Single((await staff.GetFromJsonAsync<OrderPage>($"/api/orders?sessionId={opened.Session.Id}"))!.Items);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.PostAsJsonAsync($"/api/orders/{order.Id}/reject",
            new RejectOrderRequest("Sold out"))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync($"/api/orders/{order.Id}/reject",
            new RejectOrderRequest("Guest changed their mind"))).StatusCode);
        Assert.Equal(0m, (await first.GetFromJsonAsync<SharedBill>("/api/guest/bill"))!.Amounts.Total);

        var replacementQuote = await OrderQuoteAsync(otherGuest, line);
        var replacementRequest = new SubmitOrderRequest(Guid.NewGuid(), replacementQuote.Version, [line]);
        await CreateAsync<OrderSummary>(otherGuest, "/api/guest/orders", replacementRequest);
        var requestBill = await first.PostAsync("/api/guest/bill/request", null);
        Assert.Equal("BILL_REQUESTED", (await requestBill.Content.ReadFromJsonAsync<SharedBill>())!.Status);
        Assert.Equal(HttpStatusCode.Conflict, (await first.PostAsJsonAsync("/api/guest/orders/quote", new QuoteRequest([line]))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await otherGuest.PostAsJsonAsync("/api/guest/orders", replacementRequest)).StatusCode);
    }

    [PostgresFact]
    public async Task Merging_moves_order_totals_but_keeps_personal_order_history_scoped_and_keys_idempotent()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (tableOne, _) = await CreateTableAsync(owner, "ORDER3");
        var (tableTwo, _) = await CreateTableAsync(owner, "ORDER4");
        var openedOne = await OpenAsync(owner, tableOne.Id);
        var openedTwo = await OpenAsync(owner, tableTwo.Id);
        using var first = GuestClient(await JoinAsync(openedOne.OrderingToken));
        using var second = GuestClient(await JoinAsync(openedTwo.OrderingToken));
        var item = await GuestProductAsync(owner, "SNACK", 6m, null, []);
        var draft = new CartLineRequest(item.Id, null, 1, [], null);
        var quote1 = await OrderQuoteAsync(first, draft);
        var quote2 = await OrderQuoteAsync(second, draft);
        var request = new SubmitOrderRequest(Guid.NewGuid(), quote1.Version, [draft]);
        var order = await CreateAsync<OrderSummary>(first, "/api/guest/orders", request);
        await CreateAsync<OrderSummary>(second, "/api/guest/orders", new SubmitOrderRequest(Guid.NewGuid(), quote2.Version, [draft]));

        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync($"/api/table-sessions/{openedOne.Session.Id}/merge",
            new MergeRequest(openedTwo.Session.Id))).StatusCode);
        var bill = (await first.GetFromJsonAsync<SharedBill>("/api/guest/bill"))!;
        Assert.Equal("ORDER4", bill.TableNumber);
        Assert.Equal(2, bill.OrderCount);
        Assert.Equal(12m, bill.Amounts.Total);
        Assert.Single((await first.GetFromJsonAsync<OrderPage>("/api/guest/orders"))!.Items);
        Assert.Single((await second.GetFromJsonAsync<OrderPage>("/api/guest/orders"))!.Items);
        var replay = await first.PostAsJsonAsync("/api/guest/orders", request);
        Assert.Equal(HttpStatusCode.OK, replay.StatusCode);
        Assert.Equal(order.Id, (await replay.Content.ReadFromJsonAsync<OrderSummary>())!.Id);
    }

    [PostgresFact]
    public async Task Successful_request_retries_do_not_consume_the_per_guest_order_limit()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (table, _) = await CreateTableAsync(owner, "ORDER5");
        var opened = await OpenAsync(owner, table.Id);
        using var guest = GuestClient(await JoinAsync(opened.OrderingToken));
        var item = await GuestProductAsync(owner, "WATER-4", 1m, null, []);
        var line = new CartLineRequest(item.Id, null, 1, [], null);
        var quote = await OrderQuoteAsync(guest, line);
        var request = new SubmitOrderRequest(Guid.NewGuid(), quote.Version, [line]);
        await CreateAsync<OrderSummary>(guest, "/api/guest/orders", request);
        for (var i = 0; i < 7; i++)
            await CreateAsync<OrderSummary>(guest, "/api/guest/orders", request with { IdempotencyKey = Guid.NewGuid() });

        var limited = await guest.PostAsJsonAsync("/api/guest/orders", request with { IdempotencyKey = Guid.NewGuid() });
        Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
        Assert.NotNull(limited.Headers.RetryAfter);
        Assert.Equal(HttpStatusCode.OK, (await guest.PostAsJsonAsync("/api/guest/orders", request)).StatusCode);
    }

    private static async Task<CartQuote> OrderQuoteAsync(HttpClient guest, params CartLineRequest[] lines)
    {
        var response = await guest.PostAsJsonAsync("/api/guest/orders/quote", new QuoteRequest(lines));
        Assert.True(response.StatusCode == HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<CartQuote>())!;
    }

    private static Task<ProductResponse> GuestProductAsync(HttpClient owner, string sku, decimal price, long? category, long[] groups,
        string mode = "NONE", int quantity = 0) => CreateAsync<ProductResponse>(owner, "/api/products",
        new CreateProductRequest(sku, "Coffee " + sku, null, price, 0.50m, quantity, 0, Catalog:
            new ProductCatalogRequest(category, null, "កាហ្វេ " + sku, null, null, "DRINK", mode, 5, 0, true, groups)));
}
