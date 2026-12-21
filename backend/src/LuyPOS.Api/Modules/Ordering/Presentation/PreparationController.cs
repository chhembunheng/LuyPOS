using LuyPOS.Api.Modules.Identity.Presentation;
using LuyPOS.Api.Modules.Ordering.Application;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Shared.Application;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Ordering.Presentation;

[ApiController]
[Authorize]
[Route("api/preparation/{queue}")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class PreparationController(FulfillmentService fulfillment) : ControllerBase
{
    [HttpGet]
    public Task<PreparationQueue> Queue(string queue, CancellationToken ct) =>
        fulfillment.QueueAsync(IsBar(queue), User.ToEmployeeSession(), ct);

    [HttpPost("stations/{stationId:long}/items/{itemId:long}/prepare")]
    public Task<IActionResult> Prepare(string queue, long stationId, long itemId, CancellationToken ct) =>
        ItemAsync(queue, stationId, itemId, "prepare", ct);

    [HttpPost("stations/{stationId:long}/items/{itemId:long}/ready")]
    public Task<IActionResult> Ready(string queue, long stationId, long itemId, CancellationToken ct) =>
        ItemAsync(queue, stationId, itemId, "ready", ct);

    private async Task<IActionResult> ItemAsync(string queue, long stationId, long itemId, string action, CancellationToken ct)
    {
        await fulfillment.StationItemAsync(IsBar(queue), stationId, itemId, action, User.ToEmployeeSession(), ct);
        return NoContent();
    }

    [HttpPost("stations/{stationId:long}/orders/{id:long}/ready")]
    public async Task<IActionResult> Ticket(string queue, long stationId, long id, CancellationToken ct)
    {
        await fulfillment.TicketReadyAsync(IsBar(queue), stationId, id, User.ToEmployeeSession(), ct);
        return NoContent();
    }

    private static bool IsBar(string queue) => queue switch
    {
        "kitchen" => false,
        "bar" => true,
        _ => throw new NotFoundException("Preparation queue was not found.")
    };
}
