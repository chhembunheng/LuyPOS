using LuyPOS.Api.Modules.Identity.Presentation;
using LuyPOS.Api.Modules.Inventory.Application;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Inventory.Presentation;

[ApiController]
[Route("api/purchases")]
[Authorize(Policy = "purchase.view")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class PurchasesController(PurchaseService service, IInventoryRepository repository) : ControllerBase
{
    [HttpGet]
    public Task<InventoryPage<PurchaseListItem>> List([FromQuery] PurchaseQuery query, CancellationToken ct) => service.ListAsync(query, ct);

    [HttpGet("{id:long}")]
    public Task<PurchaseView> Get(long id, CancellationToken ct) => service.GetAsync(id, ct);

    [HttpGet("suppliers")]
    public async Task<InventoryPage<PurchaseSupplierOption>> SupplierOptions([FromQuery] SupplierQuery query, CancellationToken ct)
    {
        query.IncludeInactive = false;
        var page = await repository.SuppliersAsync(query, ct);
        return new InventoryPage<PurchaseSupplierOption>(page.Items.Select(x => new PurchaseSupplierOption(x.Id, x.Code, x.Name)).ToArray(),
            page.Page, page.PageSize, page.Total);
    }

    [HttpGet("products")]
    public async Task<PurchaseProductOptions> ProductOptions([FromQuery] StockQuery query, CancellationToken ct)
    {
        query.IncludeInactive = false;
        query.LowStock = false;
        var (products, total) = await repository.StockAsync(query, ct);
        return new PurchaseProductOptions(products.Select(x => new PurchaseProductOption(x.Id, x.Sku, x.Name)).ToArray(),
            query.Page, query.PageSize, total, await repository.CurrencyAsync(ct));
    }

    [HttpPost]
    [Authorize(Policy = "purchase.create")]
    public async Task<ActionResult<PurchaseView>> Create(PurchaseRequest request, CancellationToken ct)
    {
        var purchase = await service.SaveAsync(null, request, User.EmployeeId(), ct);
        return CreatedAtAction(nameof(Get), new { id = purchase.Id }, purchase);
    }

    [HttpPut("{id:long}")]
    [Authorize(Policy = "purchase.update")]
    public Task<PurchaseView> Update(long id, PurchaseRequest request, CancellationToken ct) =>
        service.SaveAsync(id, request, User.EmployeeId(), ct);

    [HttpPost("{id:long}/receive")]
    [Authorize(Policy = "purchase.receive")]
    public Task<PurchaseView> Receive(long id, PurchaseActionRequest request, CancellationToken ct) =>
        service.ReceiveAsync(id, request.Revision, User.EmployeeId(), ct);

    [HttpPost("{id:long}/cancel")]
    [Authorize(Policy = "purchase.cancel")]
    public Task<PurchaseView> Cancel(long id, PurchaseActionRequest request, CancellationToken ct) =>
        service.CancelAsync(id, request, User.EmployeeId(), ct);
}

