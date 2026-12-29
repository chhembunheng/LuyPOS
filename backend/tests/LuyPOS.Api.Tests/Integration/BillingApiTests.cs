using System.Net;
using System.Net.Http.Json;
using LuyPOS.Api.Modules.Billing.Application;
using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Ordering.Application;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Modules.RestaurantSettings.Application;
using Npgsql;

namespace LuyPOS.Api.Tests.Integration;

public sealed partial class RestaurantApiTests
{
    [PostgresFact]
    public async Task Takeaway_orders_use_preparation_and_checkout_without_occupying_a_table()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (table, _) = await CreateTableAsync(owner, "TAKEOUT");
        var takeaway = await CreateAsync<TakeawayResponse>(owner, "/api/pos/takeaways", new {});
        var other = await CreateAsync<TakeawayResponse>(owner, "/api/pos/takeaways", new {});
        Assert.Null(takeaway.Session.TableId);
        Assert.NotEqual(takeaway.Number, other.Number);
        Assert.Equal("AVAILABLE", (await owner.GetFromJsonAsync<TableResponse>($"/api/tables/{table.Id}"))!.State);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.GetAsync($"/api/table-sessions/{takeaway.Session.Id}/ordering-qr")).StatusCode);
        var product = await RoutedProductAsync(owner, "TAKEOUT-ITEM", 1, 0, "NONE");
        var order = await ManualOrderAsync(owner, takeaway.Session.Id, [new(product.Id, null, 1, [], null)]);
        Assert.Equal(takeaway.Number, order.TableNumber);
        await ServeOrderAsync(owner, order, 1, "kitchen");
        var invoiceResult = await owner.PostAsJsonAsync($"/api/invoices/sessions/{takeaway.Session.Id}", new IssueInvoiceRequest(0, null));
        Assert.Equal(HttpStatusCode.OK, invoiceResult.StatusCode);
        var invoice = (await invoiceResult.Content.ReadFromJsonAsync<InvoiceView>())!;
        Assert.Equal(takeaway.Number, invoice.TableNumber);
        var payment = new RecordPaymentRequest(Guid.NewGuid(), "CASH_USD", "TABLE", null, null, null, null, invoice.Total, null, false);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync($"/api/invoices/{invoice.Id}/payments", payment)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsync($"/api/invoices/{invoice.Id}/checkout", null)).StatusCode);
        var active = (await owner.GetFromJsonAsync<DiningPage<TakeawayResponse>>("/api/pos/takeaways"))!;
        Assert.Equal(other.Session.Id, Assert.Single(active.Items).Session.Id);
        Assert.Equal("AVAILABLE", (await owner.GetFromJsonAsync<TableResponse>($"/api/tables/{table.Id}"))!.State);
    }
    [PostgresFact]
    public async Task New_khqr_grant_starts_disabled_in_production_until_settings_are_enabled()
    {
        var productionDatabase = databaseName + "_prod";
        await RunAdminAsync($"""CREATE DATABASE "{productionDatabase}" """);
        try
        {
            var connection = new NpgsqlConnectionStringBuilder(adminConnection) { Database = productionDatabase };
            await using var application = Program.BuildApplication([
                "--environment=Production", "--Database:MigrateOnStartup=true", "--urls=http://127.0.0.1:0",
                "--Logging:LogLevel:Default=Warning", $"--ConnectionStrings:DefaultConnection={connection.ConnectionString}",
                $"--AppSettings:JwtSecretKey={NewPassword()}", $"--Bootstrap:Owner:Username={Owner}",
                "--Bootstrap:Owner:Email=prod@example.test", $"--Bootstrap:Owner:Password={OwnerPassword}"
            ]);
            await Program.InitializeAsync(application);
            await application.StartAsync();
            using var owner = new HttpClient { BaseAddress = new Uri(application.Urls.Single()) };
            var login = await owner.PostAsJsonAsync("/api/auth/login", new { username = Owner, password = OwnerPassword });
            Assert.Equal(HttpStatusCode.OK, login.StatusCode);
            var access = (await login.Content.ReadFromJsonAsync<UserLoginRespone>())!;
            owner.DefaultRequestHeaders.Authorization = new("Bearer", access.Token);
            Assert.DoesNotContain("payment.khqr", (await owner.GetFromJsonAsync<EmployeeSession>("/api/auth/me"))!.Permissions);
            Assert.Equal(HttpStatusCode.Forbidden, (await owner.GetAsync("/api/branches")).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await owner.PostAsJsonAsync("/api/roles/catalog/enable",
                new EnableCapabilitiesRequest(["branch.view"]))).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync("/api/branches")).StatusCode);
            var settings = (await owner.GetFromJsonAsync<SettingsRequest>("/api/settings"))!;
            var enabled = await owner.PutAsJsonAsync("/api/settings", settings with { PaymentMethods = ["CASH_USD", "KHQR"] });
            Assert.Equal(HttpStatusCode.OK, enabled.StatusCode);
            Assert.Contains("payment.khqr", (await owner.GetFromJsonAsync<EmployeeSession>("/api/auth/me"))!.Permissions);
            await application.StopAsync();
        }
        finally { await RunAdminAsync($"""DROP DATABASE IF EXISTS "{productionDatabase}" """); }
    }

    [PostgresFact]
    public async Task Manual_order_edits_are_audited_and_leave_direct_stock_available_until_confirmation()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (table, _) = await CreateTableAsync(owner, "MANUAL6");
        var session = await OpenAsync(owner, table.Id);
        using var guest = GuestClient(await JoinAsync(session.OrderingToken));
        var product = await RoutedProductAsync(owner, "POS-STOCK", 2, 2, "DIRECT");
        var (cashier, _) = await FulfillmentEmployeeAsync(owner, "order-cashier", ["order.view", "order.create", "order.update"]);
        using (cashier)
        {
            var order = await ManualOrderAsync(cashier, session.Session.Id, [new(product.Id, null, 2, [], "Keep cold")]);
            var (draftResponse, first) = await EditableOrderAsync(cashier, session.Session.Id, order.Id);
            Assert.Equal(HttpStatusCode.OK, draftResponse.StatusCode);
            Assert.Equal(2, Assert.Single(first!).Quantity);
            var edited = await ManualOrderAsync(cashier, session.Session.Id, [new(product.Id, null, 2, [], "No ice")], order.Id);
            Assert.Equal("STAFF_POS", edited.Source);
            Assert.NotEqual(order.Id, edited.Id);
            Assert.Equal("CANCELLED", (await cashier.GetFromJsonAsync<OrderSummary>($"/api/orders/{order.Id}"))!.Status);
            Assert.Empty((await guest.GetFromJsonAsync<OrderPage>("/api/guest/orders"))!.Items);
            Assert.Equal(5m, (await guest.GetFromJsonAsync<SharedBill>("/api/guest/bill"))!.Amounts.Total);
            Assert.Equal(HttpStatusCode.Forbidden, (await cashier.PostAsync($"/api/orders/{edited.Id}/confirm", null)).StatusCode);
            await ServeOrderAsync(owner, edited, 2, "bar");
            Assert.Equal(HttpStatusCode.Conflict, (await EditableOrderAsync(cashier, session.Session.Id, edited.Id)).Response.StatusCode);
            var snapshot = (await owner.GetFromJsonAsync<LuyPOS.Api.Modules.Catalog.Application.Contracts.ProductResponse>($"/api/products/{product.Id}"))!;
            Assert.Equal(0, snapshot.QuantityOnHand);
        }
    }

    [PostgresFact]
    public async Task Discounts_allocations_parallel_payment_retries_and_checkout_preserve_invoice_totals()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (table, _) = await CreateTableAsync(owner, "SPLIT6");
        var session = await OpenAsync(owner, table.Id);
        using var guest = GuestClient(await JoinAsync(session.OrderingToken));
        var product = await RoutedProductAsync(owner, "MIXED6", 1, 0, "NONE");
        var order = await SubmitItemsAsync(guest, new(product.Id, null, 1, [], "A"), new(product.Id, null, 1, [], "B"));
        var staffOrder = await ManualOrderAsync(owner, session.Session.Id, [new(product.Id, null, 2, [], "C")]);
        var issuePath = $"/api/invoices/sessions/{session.Session.Id}";
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync(issuePath, new IssueInvoiceRequest(0, null))).StatusCode);
        await ServeOrderAsync(owner, order, 1, "kitchen");
        await ServeOrderAsync(owner, staffOrder, 1, "kitchen");
        var (employee, _) = await FulfillmentEmployeeAsync(owner, "no-discount", ["payment.view", "payment.create"]);
        using (employee)
            Assert.Equal(HttpStatusCode.Forbidden, (await employee.PostAsJsonAsync(issuePath, new IssueInvoiceRequest(1, "Test"))).StatusCode);

        var issue = new IssueInvoiceRequest(1m, "Courtesy");
        var issued = await Task.WhenAll(owner.PostAsJsonAsync(issuePath, issue), owner.PostAsJsonAsync(issuePath, issue));
        Assert.All(issued, response => Assert.Equal(HttpStatusCode.OK, response.StatusCode));
        var first = (await issued[0].Content.ReadFromJsonAsync<InvoiceView>())!;
        Assert.Equal(first.Id, (await issued[1].Content.ReadFromJsonAsync<InvoiceView>())!.Id);
        Assert.Equal(9m, first.Total);
        var invoicePath = $"/api/invoices/{first.Id}";
        var guestBill = (await guest.GetFromJsonAsync<SharedBill>("/api/guest/bill"))!;
        Assert.Equal(1m, guestBill.Discount);
        Assert.Equal(9m, guestBill.Balance);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsync(invoicePath + "/checkout", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync($"/api/table-sessions/{session.Session.Id}/close", new CloseSessionRequest(false))).StatusCode);

        var cash = new RecordPaymentRequest(Guid.NewGuid(), "CASH_USD", "ITEMS", [first.Items[0].Id], null, null, 1m, 5m, null, false);
        var attempts = await Task.WhenAll(owner.PostAsJsonAsync(invoicePath + "/payments", cash), owner.PostAsJsonAsync(invoicePath + "/payments", cash));
        var payments = await Task.WhenAll(attempts.Select(x => x.Content.ReadFromJsonAsync<PaymentResult>()));
        Assert.Single(payments, x => x!.Replayed);
        var paid = payments[0]!;
        Assert.Equal(4m, paid.Payment.Change);
        Assert.Equal(1m, Assert.Single(paid.Payment.Allocations).Amount);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync(invoicePath + "/payments", cash with { Received = 10 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync(invoicePath + "/payments",
            cash with { RequestKey = Guid.NewGuid(), Amount = 3 })).StatusCode);

        var oneOrder = cash with { RequestKey = Guid.NewGuid(), Scope = "ORDER", ItemIds = null, Amount = null, OrderId = staffOrder.Id, Received = 5 };
        var second = (await (await owner.PostAsJsonAsync(invoicePath + "/payments", oneOrder)).Content.ReadFromJsonAsync<PaymentResult>())!;
        Assert.Equal(4.50m, second.Payment.Amount);
        Assert.Equal(3.50m, second.Invoice.Balance);

        var split = cash with { RequestKey = Guid.NewGuid(), Scope = "TABLE", ItemIds = null, Amount = null, EqualParts = 3,
            Method = "CASH_KHR", Received = 5000 };
        var third = (await (await owner.PostAsJsonAsync(invoicePath + "/payments", split)).Content.ReadFromJsonAsync<PaymentResult>())!;
        Assert.Equal(1.17m, third.Payment.Amount);
        Assert.Equal(320m, third.Payment.Change);
        var remaining = split with { RequestKey = Guid.NewGuid(), Method = "CASH_USD", EqualParts = null, Received = 3 };
        var last = (await (await owner.PostAsJsonAsync(invoicePath + "/payments", remaining)).Content.ReadFromJsonAsync<PaymentResult>())!;
        Assert.Equal("PAID", last.Invoice.State);
        Assert.Equal(0m, last.Invoice.Balance);
        Assert.NotNull(last.Invoice.CheckedOutAt);
        Assert.Equal("AVAILABLE", (await owner.GetFromJsonAsync<TableResponse>($"/api/tables/{table.Id}"))!.State);
        Assert.Equal(4, last.Invoice.Payments.Length);
        var checkout = await owner.PostAsync(invoicePath + "/checkout", null);
        Assert.Equal(HttpStatusCode.OK, checkout.StatusCode);
        Assert.NotNull((await checkout.Content.ReadFromJsonAsync<InvoiceView>())!.CheckedOutAt);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PostAsync($"/api/guest/seatings/{session.OrderingToken}/join", null)).StatusCode);
        Assert.Equal("COMPLETED", (await owner.GetFromJsonAsync<OrderSummary>($"/api/orders/{order.Id}"))!.Status);
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.GetAsync("/api/guest/session")).StatusCode);
        Assert.Equal("AVAILABLE", (await owner.GetFromJsonAsync<TableResponse>($"/api/tables/{table.Id}"))!.State);
    }

    [PostgresFact]
    public async Task Manual_khqr_requires_permission_reference_and_attestation_and_refunds_never_exceed_payment()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var settings = (await owner.GetFromJsonAsync<SettingsRequest>("/api/settings"))!;
        Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync("/api/settings", settings with { PaymentMethods = ["KHQR", "CASH_USD"] })).StatusCode);
        var (table, _) = await CreateTableAsync(owner, "KHQR6");
        var session = await OpenAsync(owner, table.Id);
        var product = await RoutedProductAsync(owner, "QR6", 1, 0, "NONE");
        var order = await ManualOrderAsync(owner, session.Session.Id, [new(product.Id, null, 2, [], null)]);
        await ServeOrderAsync(owner, order, 1, "kitchen");
        var billResponse = await owner.PostAsJsonAsync($"/api/invoices/sessions/{session.Session.Id}", new IssueInvoiceRequest(0, null));
        Assert.Equal(HttpStatusCode.OK, billResponse.StatusCode);
        var invoice = (await billResponse.Content.ReadFromJsonAsync<InvoiceView>())!;
        var path = $"/api/invoices/{invoice.Id}";
        var khqr = new RecordPaymentRequest(Guid.NewGuid(), "KHQR", "TABLE", null, null, null, 3m, null, " q-merchant-22 ", false);

        var (employee, _) = await FulfillmentEmployeeAsync(owner, "qr-denied", ["payment.view", "payment.create"]);
        using (employee)
        {
            Assert.Equal(HttpStatusCode.Forbidden, (await employee.PostAsJsonAsync(path + "/payments", khqr with { Verified = true })).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await employee.PostAsync(path + "/checkout", null)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync(path + "/payments", khqr)).StatusCode);
        var response = await owner.PostAsJsonAsync(path + "/payments", khqr with { Verified = true });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var payment = (await response.Content.ReadFromJsonAsync<PaymentResult>())!;
        Assert.Equal("Q-MERCHANT-22", payment.Payment.Reference);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync(path + "/payments",
            khqr with { Verified = true, RequestKey = Guid.NewGuid(), Amount = 1, Reference = "q-merchant-22" })).StatusCode);

        var paymentPath = path + $"/payments/{payment.Payment.Id}";
        var quote = (await owner.GetFromJsonAsync<RefundQuote>(paymentPath + "/refund-quote?amount=1"))!;
        var refund = new RecordRefundRequest(Guid.NewGuid(), quote.Amount, "Correction", "refund-001", true, quote.TenderAmount);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync(paymentPath + "/refunds", refund with { Verified = false })).StatusCode);
        var first = (await (await owner.PostAsJsonAsync(paymentPath + "/refunds", refund)).Content.ReadFromJsonAsync<RefundResult>())!;
        Assert.Equal(3m, first.Invoice.Balance);
        Assert.Equal("PARTIALLY_REFUNDED", first.Invoice.State);
        Assert.True((await (await owner.PostAsJsonAsync(paymentPath + "/refunds", refund)).Content.ReadFromJsonAsync<RefundResult>())!.Replayed);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync(paymentPath + "/refunds",
            refund with { RequestKey = Guid.NewGuid(), Amount = 2.01m })).StatusCode);
        var finalPayment = khqr with { RequestKey = Guid.NewGuid(), Method = "CASH_USD", Reference = null, Verified = false, Amount = null, Received = 3m };
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync(path + "/payments", finalPayment)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsync(path + "/checkout", null)).StatusCode);
        var closedRefund = new RecordRefundRequest(Guid.NewGuid(), 2m, "Post-checkout return", "refund-002", true, 2m);
        var closed = (await (await owner.PostAsJsonAsync(paymentPath + "/refunds", closedRefund)).Content.ReadFromJsonAsync<RefundResult>())!;
        Assert.NotNull(closed.Invoice.CheckedOutAt);
        Assert.Equal(0m, closed.Invoice.Balance);
        Assert.Equal("PARTIALLY_REFUNDED", closed.Invoice.State);
    }

    private static async Task<(HttpResponseMessage Response, CartLineRequest[]? Items)> EditableOrderAsync(HttpClient staff, long session, long id)
    {
        var response = await staff.GetAsync($"/api/pos/orders/{id}/draft?sessionId={session}");
        return (response, response.IsSuccessStatusCode ? await response.Content.ReadFromJsonAsync<CartLineRequest[]>() : null);
    }

    private static async Task<OrderSummary> ManualOrderAsync(HttpClient staff, long session, CartLineRequest[] items, long? replace = null)
    {
        var root = $"/api/pos/sessions/{session}";
        var response = await staff.PostAsJsonAsync(root + "/quote", new ManualQuoteRequest(items, replace));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var quote = (await response.Content.ReadFromJsonAsync<CartQuote>())!;
        var request = new ManualOrderRequest(Guid.NewGuid(), quote.Version, items, replace);
        var placed = await CreateAsync<OrderSummary>(staff, root + "/orders", request);
        var replay = await staff.PostAsJsonAsync(root + "/orders", request);
        Assert.Equal(HttpStatusCode.OK, replay.StatusCode);
        Assert.Equal(placed.Id, (await replay.Content.ReadFromJsonAsync<OrderSummary>())!.Id);
        return placed;
    }

    private static async Task ServeOrderAsync(HttpClient owner, OrderSummary order, long station, string queue)
    {
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsync($"/api/orders/{order.Id}/confirm", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.PostAsync($"/api/preparation/{queue}/stations/{station}/orders/{order.Id}/ready", null)).StatusCode);
        foreach (var line in order.Items)
            Assert.Equal(HttpStatusCode.NoContent, (await owner.PostAsync($"/api/orders/{order.Id}/items/{line.Id}/serve", null)).StatusCode);
    }
}

