using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Presentation;
using LuyPOS.Api.Modules.Inventory.Application;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Inventory.Presentation;

[ApiController]
[Route("api/inventory")]
[Authorize(Policy = "inventory.view")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class InventoryController(InventoryService service) : ControllerBase
{
    [HttpGet]
    public Task<StockPage> Stock([FromQuery] StockQuery query, CancellationToken ct) =>
        service.StockAsync(query, User.HasClaim(PermissionCatalog.Claim, "product.cost.view"), ct);

    [HttpGet("movements")]
    public Task<InventoryPage<MovementView>> History([FromQuery] MovementQuery query, CancellationToken ct) =>
        service.HistoryAsync(query, ct);

    [HttpPost("adjustments")]
    [Authorize(Policy = "inventory.manage")]
    public async Task<ActionResult<StockChangeResult>> Adjust(StockChangeRequest request, CancellationToken ct)
    {
        var response = await service.AdjustAsync(request, User.EmployeeId(), ct);
        return response.Replayed ? Ok(response) : StatusCode(StatusCodes.Status201Created, response);
    }
}

