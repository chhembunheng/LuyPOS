using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Presentation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Dining.Presentation;

[ApiController]
[Route("api/tables")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class TablesController(DiningSetupService service, TableSessionService sessions) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = "table.view")]
    public Task<TablePage> List([FromQuery] TableListQuery query, CancellationToken ct) =>
        service.TablesAsync(query, ct);

    [HttpGet("areas")]
    [Authorize(Policy = "table.areas")]
    public Task<AreaOption[]> Areas(CancellationToken ct) => service.AreaOptionsAsync(ct);

    [HttpGet("{id:long}")]
    [Authorize(Policy = "table.view")]
    public Task<TableResponse> Get(long id, CancellationToken ct) => service.TableAsync(id, ct);

    [HttpPost]
    [Authorize(Policy = "table.manage")]
    public async Task<ActionResult<TableResponse>> Create(TableRequest request, CancellationToken ct)
    {
        var table = await service.SaveTableAsync(null, request, User.EmployeeId(), ct);
        return CreatedAtAction(nameof(Get), new { id = table.Id }, table);
    }

    [HttpPut("{id:long}")]
    [Authorize(Policy = "table.manage")]
    public Task<TableResponse> Update(long id, TableRequest request, CancellationToken ct) =>
        service.SaveTableAsync(id, request, User.EmployeeId(), ct);

    [HttpDelete("{id:long}")]
    [Authorize(Policy = "table.manage")]
    public async Task<IActionResult> Delete(long id, CancellationToken ct)
    {
        await service.DeleteTableAsync(id, User.EmployeeId(), ct);
        return NoContent();
    }

    [HttpPut("{id:long}/state")]
    [Authorize(Policy = "table.manage")]
    public Task<TableResponse> State(long id, TableStateRequest request, CancellationToken ct) =>
        service.StateAsync(id, request, User.EmployeeId(), ct);

    [HttpPost("{id:long}/ready")]
    [Authorize(Policy = "table.clean")]
    public Task<TableResponse> Ready(long id, CancellationToken ct) => service.ReadyAsync(id, User.EmployeeId(), ct);

    [HttpGet("{id:long}/qr")]
    [Authorize(Policy = "table.qr.view")]
    public Task<QrResponse> Qr(long id, CancellationToken ct) => service.QrAsync(id, ct);

    [HttpGet("{id:long}/qr/png")]
    [Authorize(Policy = "table.qr.view")]
    public async Task<IActionResult> Png(long id, CancellationToken ct, [FromQuery] bool download = false)
    {
        var image = await service.QrPngAsync(id, ct);
        return download ? File(image, "image/png", "table-qr.png") : File(image, "image/png");
    }

    [HttpPost("{id:long}/qr/rotate")]
    [Authorize(Policy = "table.qr.rotate")]
    public Task<QrResponse> RotateQr(long id, CancellationToken ct) => service.RotateQrAsync(id, User.EmployeeId(), ct);

    [HttpPost("{id:long}/sessions")]
    [Authorize(Policy = "table.open")]
    public async Task<ActionResult<SessionResponse>> Open(long id, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, await sessions.OpenAsync(id, User.EmployeeId(), ct));
}
