using LuyPOS.Api.Modules.Catalog.Application;
using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Catalog.Presentation;

[ApiController]
[Route("api/stations")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class StationsController(CatalogDefinitionService service) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = "station.view")]
    public Task<CatalogPage<StationResponse>> List([FromQuery] CatalogListQuery query, CancellationToken ct) =>
        service.StationsAsync(query, ct);

    [HttpGet("{id:long}")]
    [Authorize(Policy = "station.view")]
    public Task<StationResponse> Get(long id, CancellationToken ct) => service.StationAsync(id, ct);

    [HttpPost]
    [Authorize(Policy = "station.create")]
    public async Task<ActionResult<StationResponse>> Create(StationRequest request, CancellationToken ct)
    {
        var item = await service.SaveStationAsync(null, request, ct);
        return CreatedAtAction(nameof(Get), new { id = item.Id }, item);
    }

    [HttpPut("{id:long}")]
    [Authorize(Policy = "station.update")]
    public Task<StationResponse> Update(long id, StationRequest request, CancellationToken ct) =>
        service.SaveStationAsync(id, request, ct);

    [HttpDelete("{id:long}")]
    [Authorize(Policy = "station.delete")]
    public async Task<IActionResult> Delete(long id, CancellationToken ct)
    {
        await service.RemoveStationAsync(id, ct);
        return NoContent();
    }

    [HttpGet("{id:long}/employees")]
    [Authorize(Policy = "station.assign")]
    public Task<StationAssignments> Employees(long id, CancellationToken ct) => service.AssignmentsAsync(id, ct);

    [HttpPut("{id:long}/employees")]
    [Authorize(Policy = "station.assign")]
    public Task<StationAssignments> Assign(long id, StationAssignmentRequest request, CancellationToken ct) =>
        service.AssignAsync(id, request, ct);
}
