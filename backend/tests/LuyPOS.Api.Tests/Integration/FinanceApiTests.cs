using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using LuyPOS.Api.Modules.Billing.Application;
using LuyPOS.Api.Modules.Finance.Application;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;

namespace LuyPOS.Api.Tests.Integration;

public sealed partial class RestaurantApiTests
{
    [PostgresFact]
    public async Task Cashier_shift_reconciles_cash_tenders_refunds_and_drawer_expenses_exactly_once()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var open = new OpenShiftRequest(Guid.NewGuid(), 100m, 20000m);
        var attempts = await Task.WhenAll(owner.PostAsJsonAsync("/api/shifts", open), owner.PostAsJsonAsync("/api/shifts", open));
        Assert.All(attempts, response => Assert.Equal(HttpStatusCode.OK, response.StatusCode));
        var shift = (await attempts[0].Content.ReadFromJsonAsync<ShiftView>())!;
        Assert.Equal(shift.Id, (await attempts[1].Content.ReadFromJsonAsync<ShiftView>())!.Id);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync("/api/shifts", open with { RequestKey = Guid.NewGuid() })).StatusCode);
        var shiftPath = $"/api/shifts/{shift.Id}";
        var movement = new ManualCashRequest(Guid.NewGuid(), "IN", "USD", 5m, "Added change");
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync(shiftPath + "/cash", movement)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync(shiftPath + "/cash", movement)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync(shiftPath + "/cash",
            movement with { RequestKey = Guid.NewGuid(), Kind = "OUT", Amount = 500m })).StatusCode);

        var (table, _) = await CreateTableAsync(owner, "FINANCE8");
        var sitting = await OpenAsync(owner, table.Id);
        var product = await RoutedProductAsync(owner, "FINANCE8-TEA", 1, 0, "NONE");
        var order = await ManualOrderAsync(owner, sitting.Session.Id, [new CartLineRequest(product.Id, null, 2, [], "one shift")]);
        await ServeOrderAsync(owner, order, 1, "kitchen");
        var issued = await owner.PostAsJsonAsync($"/api/invoices/sessions/{sitting.Session.Id}", new IssueInvoiceRequest(0, null));
        Assert.Equal(HttpStatusCode.OK, issued.StatusCode);
        var invoice = (await issued.Content.ReadFromJsonAsync<InvoiceView>())!;
        var pay = new RecordPaymentRequest(Guid.NewGuid(), "CASH_USD", "TABLE", null, null, null, null, 8m, null, false);
        var payPath = $"/api/invoices/{invoice.Id}/payments";
        var recorded = await owner.PostAsJsonAsync(payPath, pay);
        Assert.Equal(HttpStatusCode.OK, recorded.StatusCode);
        var payment = (await recorded.Content.ReadFromJsonAsync<PaymentResult>())!.Payment;
        Assert.Equal(3m, payment.Change);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync(payPath, pay)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsync($"/api/invoices/{invoice.Id}/checkout", null)).StatusCode);

        var refund = new RecordRefundRequest(Guid.NewGuid(), 1m, "Returned to guest", null, false, 1m);
        var refundPath = $"{payPath}/{payment.Id}/refunds";
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync(refundPath, refund)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync(refundPath, refund)).StatusCode);

        var expense = new ExpenseRequest(Guid.NewGuid(), "WATER", null, "USD", 2m, "Water bill", null, true);
        var created = await owner.PostAsJsonAsync("/api/expenses", expense);
        Assert.Equal(HttpStatusCode.OK, created.StatusCode);
        var cashExpense = (await created.Content.ReadFromJsonAsync<ExpenseView>())!;
        Assert.Equal(shift.Id, cashExpense.ShiftId);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync("/api/expenses", expense)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync($"/api/expenses/{cashExpense.Id}/void",
            new RejectOrderRequest("Drawer payment reversed"))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync("/api/expenses", expense with
        {
            RequestKey = Guid.NewGuid(), Amount = 3m, FromDrawer = false, Category = "RENT"
        })).StatusCode);

        var close = await owner.PostAsJsonAsync(shiftPath + "/close", new CloseShiftRequest(108m, 20000m, "Counted"));
        Assert.Equal(HttpStatusCode.OK, close.StatusCode);
        var closed = (await close.Content.ReadFromJsonAsync<ShiftView>())!;
        var drawer = Assert.Single(closed.Cash, x => x.Currency == "USD");
        Assert.Equal(109m, drawer.Expected);
        Assert.Equal(-1m, drawer.Difference);
        Assert.Equal(5m, drawer.Sales);
        Assert.Equal(1m, drawer.Refunds);
        Assert.Equal(5, closed.Entries.Length);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync(shiftPath + "/cash",
            movement with { RequestKey = Guid.NewGuid() })).StatusCode);

        using var profit = JsonDocument.Parse(await owner.GetStringAsync("/api/reports?kind=profit"));
        var line = Assert.Single(profit.RootElement.GetProperty("rows").EnumerateArray());
        Assert.Equal("USD", line[0].GetString());
        Assert.Equal(5m, line[1].GetDecimal());
        Assert.Equal(1m, line[2].GetDecimal());
        Assert.Equal(2m, line[3].GetDecimal());
        Assert.Equal(3m, line[4].GetDecimal());
        Assert.Equal(-1m, line[6].GetDecimal());
        Assert.Equal(0, line[7].GetInt32());

        using var products = JsonDocument.Parse(await owner.GetStringAsync("/api/reports?kind=products"));
        var sold = Assert.Single(products.RootElement.GetProperty("rows").EnumerateArray());
        Assert.Equal(product.Sku, sold[0].GetString());
        Assert.Equal(2, sold[3].GetInt32());
        Assert.Equal(5m, sold[4].GetDecimal());

        using var closing = JsonDocument.Parse(await owner.GetStringAsync("/api/reports?kind=daily-closing"));
        var day = Assert.Single(closing.RootElement.GetProperty("rows").EnumerateArray());
        Assert.Equal("USD", day[1].GetString());
        Assert.Equal(5m, day[2].GetDecimal());
        Assert.Equal(0m, day[3].GetDecimal());
        Assert.Equal(1m, day[5].GetDecimal());
        Assert.Equal(4m, day[6].GetDecimal());
        Assert.Equal(3m, day[7].GetDecimal());
        Assert.Equal(1m, day[8].GetDecimal());
        using var methods = JsonDocument.Parse(await owner.GetStringAsync("/api/reports?kind=payment-methods"));
        var method = Assert.Single(methods.RootElement.GetProperty("rows").EnumerateArray());
        Assert.Equal(4m, method[4].GetDecimal());
        using var values = JsonDocument.Parse(await owner.GetStringAsync("/api/reports?kind=order-value"));
        var value = Assert.Single(values.RootElement.GetProperty("rows").EnumerateArray());
        Assert.Equal(1, value[1].GetInt32());
        Assert.Equal(5m, value[4].GetDecimal());
        foreach (var kind in new[] { "expense-categories", "expense-days" })
        {
            using var summary = JsonDocument.Parse(await owner.GetStringAsync($"/api/reports?kind={kind}"));
            var entry = Assert.Single(summary.RootElement.GetProperty("rows").EnumerateArray());
            Assert.Equal(1, entry[2].GetInt32());
            Assert.Equal(3m, entry[3].GetDecimal());
        }

        var dashboard = (await owner.GetFromJsonAsync<DashboardMetrics>("/api/dashboard"))!;
        Assert.Equal(4m, Assert.Single(dashboard.Revenue!).Amount);
        Assert.Equal(3m, Assert.Single(dashboard.Expenses!).Amount);
        Assert.Equal(2m, Assert.Single(dashboard.GrossProfit!).Amount);
        Assert.Equal(1, dashboard.OrderCount);
    }

    [PostgresFact]
    public async Task Reports_and_exports_enforce_the_underlying_capability_and_keep_shift_detail_private()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (staff, _) = await FulfillmentEmployeeAsync(owner, "shift-viewer", ["dashboard.view", "report.view", "shift.view", "expense.view"]);
        using (staff)
        {
            var opened = await owner.PostAsJsonAsync("/api/shifts", new OpenShiftRequest(Guid.NewGuid(), 0, 0));
            var shift = (await opened.Content.ReadFromJsonAsync<ShiftView>())!;
            Assert.Equal(HttpStatusCode.NotFound, (await staff.GetAsync($"/api/shifts/{shift.Id}")).StatusCode);
            Assert.Empty((await staff.GetFromJsonAsync<FinancePage<ShiftRow>>("/api/shifts"))!.Items);
            Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/reports?kind=sales")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/reports/excel?kind=expenses")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await staff.PostAsJsonAsync("/api/expenses",
                new ExpenseRequest(Guid.NewGuid(), "OTHER", null, "USD", 2, "Not permitted", null, false))).StatusCode);
            Assert.Null((await staff.GetFromJsonAsync<DashboardMetrics>("/api/dashboard"))!.Revenue);
        }
        foreach (var kind in new[] { "daily-closing", "sales", "products", "categories", "employees", "payments", "inventory", "movements",
            "expenses", "profit", "cancelled", "refunds", "shifts", "payment-methods", "order-value", "expense-categories", "expense-days", "low-stock" })
        {
            var response = await owner.GetAsync($"/api/reports?kind={kind}&group=week");
            Assert.True(response.IsSuccessStatusCode, $"Report {kind} returned {response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
            var report = (await response.Content.ReadFromJsonAsync<ReportView>())!;
            Assert.NotEmpty(report.Columns);
            Assert.All(report.Rows, row => Assert.Equal(report.Columns.Length, row.Length));

            var workbook = await owner.GetAsync($"/api/reports/excel?kind={kind}&group=week");
            Assert.True(workbook.IsSuccessStatusCode, $"Excel report {kind} returned {workbook.StatusCode}");
            Assert.Contains(".xlsx", workbook.Content.Headers.ContentDisposition!.FileName);
            Assert.Equal("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", workbook.Content.Headers.ContentType!.MediaType);
        }
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.GetAsync("/api/reports?kind=invalid")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.GetAsync("/api/reports/excel?kind=invalid")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.GetAsync("/api/reports?from=2024-01-01&to=2026-01-01")).StatusCode);
    }
}
