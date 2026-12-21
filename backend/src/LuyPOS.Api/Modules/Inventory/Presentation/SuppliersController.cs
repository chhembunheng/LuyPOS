using LuyPOS.Api.Modules.Identity.Presentation;
using LuyPOS.Api.Modules.Inventory.Application;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Inventory.Presentation;

[ApiController]
[Route("api/suppliers")]
[Authorize(Policy = "supplier.view")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class SuppliersController(SupplierService service) : ControllerBase
{
    [HttpGet]
    public Task<InventoryPage<SupplierView>> List([FromQuery] SupplierQuery query, CancellationToken ct) => service.ListAsync(query, ct);

    [HttpGet("{id:long}")]
    public Task<SupplierView> Get(long id, CancellationToken ct) => service.GetAsync(id, ct);

    [HttpPost]
    [Authorize(Policy = "supplier.create")]
    public async Task<ActionResult<SupplierView>> Create(SupplierRequest request, CancellationToken ct)
    {
        var supplier = await service.SaveAsync(null, request, User.EmployeeId(), ct);
        return CreatedAtAction(nameof(Get), new { id = supplier.Id }, supplier);
    }

    [HttpPut("{id:long}")]
    [Authorize(Policy = "supplier.update")]
    public Task<SupplierView> Update(long id, SupplierRequest request, CancellationToken ct) =>
        service.SaveAsync(id, request, User.EmployeeId(), ct);

    [HttpDelete("{id:long}")]
    [Authorize(Policy = "supplier.archive")]
    public async Task<IActionResult> Archive(long id, CancellationToken ct)
    {
        await service.ArchiveAsync(id, User.EmployeeId(), ct);
        return NoContent();
    }
}

