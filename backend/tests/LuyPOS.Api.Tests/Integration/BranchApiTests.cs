using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using LuyPOS.Api.Modules.Billing.Application;
using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Modules.RestaurantSettings.Application;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;

namespace LuyPOS.Api.Tests.Integration;

public sealed partial class RestaurantApiTests
{
    [PostgresFact]
    public async Task Branches_isolate_products_tables_guests_stations_and_employee_access()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var branch = await CreateAsync<Branch>(owner, "/api/branches", new BranchRequest("SR", "Siem Reap", "Sivatha Road"));
        Assert.NotEqual(Branch.MainId, branch.Id);
        using var secondBranch = new HttpClient { BaseAddress = owner.BaseAddress };
        secondBranch.DefaultRequestHeaders.Authorization = owner.DefaultRequestHeaders.Authorization;
        secondBranch.DefaultRequestHeaders.Add(BranchScope.Header, branch.Id.ToString());
        Assert.Equal(branch.Id, (await secondBranch.GetFromJsonAsync<EmployeeSession>("/api/auth/me"))!.BranchId);
        var firstItem = await GuestProductAsync(owner, "SHARED-SKU", 2m, null, []);
        var otherItem = await GuestProductAsync(secondBranch, "SHARED-SKU", 4m, null, [], "DIRECT", 5);
        Assert.NotEqual(firstItem.Id, otherItem.Id);
        Assert.Equal(HttpStatusCode.NotFound, (await owner.GetAsync($"/api/products/{otherItem.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await secondBranch.GetAsync($"/api/products/{firstItem.Id}")).StatusCode);
        var (mainTable, _) = await CreateTableAsync(owner, "BRANCH-TABLE");
        var (branchTable, token) = await CreateTableAsync(secondBranch, "BRANCH-TABLE");
        Assert.Equal(HttpStatusCode.NotFound, (await owner.GetAsync($"/api/tables/{branchTable.Id}")).StatusCode);
        var menu = (await client.GetFromJsonAsync<PublicRestaurantMenu>($"/api/guest/tables/{token}/menu"))!;
        Assert.Contains(menu.Products, x => x.Id == otherItem.Id);
        Assert.DoesNotContain(menu.Products, x => x.Id == firstItem.Id);
        var line = new CartLineRequest(otherItem.Id, null, 2, [], null);
        var path = $"/api/guest/tables/{token}/orders";
        var quote = (await (await client.PostAsJsonAsync(path + "/quote", new QuoteRequest([line]))).Content.ReadFromJsonAsync<CartQuote>())!;
        var result = await CreateAsync<PublicOrderSubmission>(client, path, new PublicOrderRequest(
            Convert.ToHexString(RandomNumberGenerator.GetBytes(32)), new SubmitOrderRequest(Guid.NewGuid(), quote.Version, [line])));
        Assert.Equal("AVAILABLE", (await owner.GetFromJsonAsync<TableResponse>($"/api/tables/{mainTable.Id}"))!.State);
        Assert.Equal("OCCUPIED", (await secondBranch.GetFromJsonAsync<TableResponse>($"/api/tables/{branchTable.Id}"))!.State);
        Assert.Equal(HttpStatusCode.NotFound, (await owner.GetAsync($"/api/orders/{result.Order.Id}")).StatusCode);
        var orderSearch = "/api/orders?search=" + Uri.EscapeDataString(result.Order.Number);
        Assert.Empty((await owner.GetFromJsonAsync<OrderPage>(orderSearch))!.Items);
        Assert.Equal(result.Order.Id, Assert.Single((await secondBranch.GetFromJsonAsync<OrderPage>(orderSearch))!.Items).Id);
        Assert.Equal(result.Order.Id, Assert.Single((await secondBranch.GetFromJsonAsync<OrderPage>("/api/orders?search=branch-table"))!.Items).Id);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(orderSearch)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await secondBranch.PostAsync($"/api/orders/{result.Order.Id}/confirm", null)).StatusCode);
        using var guest = GuestClient(new GuestJoinResponse(result.Credential, result.Session));
        Assert.Equal(8m, (await guest.GetFromJsonAsync<SharedBill>("/api/guest/bill"))!.Amounts.Total);
        Assert.Empty((await owner.GetFromJsonAsync<PreparationQueue>("/api/preparation/kitchen"))!.Items);
        Assert.Single((await secondBranch.GetFromJsonAsync<PreparationQueue>("/api/preparation/kitchen"))!.Items);
        Assert.Equal(3, (await secondBranch.GetFromJsonAsync<ProductResponse>($"/api/products/{otherItem.Id}"))!.QuantityOnHand);
        var kitchen = (await secondBranch.GetFromJsonAsync<PreparationQueue>("/api/preparation/kitchen"))!;
        var item = Assert.Single(kitchen.Items);
        Assert.Equal(HttpStatusCode.NoContent, (await secondBranch.PostAsync($"/api/preparation/kitchen/stations/{item.StationId}/items/{item.Id}/ready", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await secondBranch.PostAsync($"/api/orders/{result.Order.Id}/items/{item.Id}/serve", null)).StatusCode);
        var session = (await secondBranch.GetFromJsonAsync<TableResponse>($"/api/tables/{branchTable.Id}"))!.Session!;
        var issue = await secondBranch.PostAsJsonAsync($"/api/invoices/sessions/{session.Id}", new IssueInvoiceRequest(0, null));
        Assert.Equal(HttpStatusCode.OK, issue.StatusCode);
        var invoice = (await issue.Content.ReadFromJsonAsync<InvoiceView>())!;
        Assert.Equal(HttpStatusCode.NotFound, (await owner.GetAsync($"/api/invoices/{invoice.Id}")).StatusCode);
        var invoiceSearch = "/api/invoices?search=" + Uri.EscapeDataString(invoice.Number);
        Assert.Empty((await owner.GetFromJsonAsync<InvoicePage>(invoiceSearch))!.Items);
        Assert.Equal(invoice.Id, Assert.Single((await secondBranch.GetFromJsonAsync<InvoicePage>(invoiceSearch))!.Items).Id);
        Assert.Equal(invoice.Id, Assert.Single((await secondBranch.GetFromJsonAsync<InvoicePage>("/api/invoices?search=branch-table"))!.Items).Id);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(invoiceSearch)).StatusCode);
        var payment = new RecordPaymentRequest(Guid.NewGuid(), "CASH_USD", "TABLE", null, null, null, null, invoice.Total, null, false);
        Assert.Equal(HttpStatusCode.OK, (await secondBranch.PostAsJsonAsync($"/api/invoices/{invoice.Id}/payments", payment)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await secondBranch.PostAsync($"/api/invoices/{invoice.Id}/checkout", null)).StatusCode);
        using var otherReport = JsonDocument.Parse(await secondBranch.GetStringAsync("/api/reports?kind=products"));
        var sold = Assert.Single(otherReport.RootElement.GetProperty("rows").EnumerateArray());
        Assert.Equal(8m, sold[4].GetDecimal());
        using var mainReport = JsonDocument.Parse(await owner.GetStringAsync("/api/reports?kind=products"));
        Assert.Empty(mainReport.RootElement.GetProperty("rows").EnumerateArray());

        var (staff, employeeId) = await FulfillmentEmployeeAsync(owner, "branch-worker", ["product.view", "table.view"]);
        using (staff)
        {
            staff.DefaultRequestHeaders.Add(BranchScope.Header, branch.Id.ToString());
            Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/products")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync($"/api/branches/{branch.Id}/employees",
                new BranchAssignmentsRequest([employeeId]))).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await staff.GetAsync($"/api/products/{otherItem.Id}")).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await staff.GetAsync($"/api/products/{firstItem.Id}")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/branches")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync(orderSearch)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync(invoiceSearch)).StatusCode);
        }
    }
}
