using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Presentation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Dining.Presentation;

[ApiController]
[Route("api/dining-areas")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class DiningAreasController(DiningSetupService service) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = "area.view")]
    public Task<DiningPage<AreaResponse>> List([FromQuery] DiningListQuery query, CancellationToken ct) =>
        service.AreasAsync(query, ct);

    [HttpPost]
    [Authorize(Policy = "area.create")]
    public async Task<ActionResult<AreaResponse>> Create(AreaRequest request, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, await service.SaveAreaAsync(null, request, User.EmployeeId(), ct));

    [HttpPut("{id:long}")]
    [Authorize(Policy = "area.update")]
    public Task<AreaResponse> Update(long id, AreaRequest request, CancellationToken ct) =>
        service.SaveAreaAsync(id, request, User.EmployeeId(), ct);

    [HttpDelete("{id:long}")]
    [Authorize(Policy = "area.delete")]
    public async Task<IActionResult> Delete(long id, CancellationToken ct)
    {
        await service.DeleteAreaAsync(id, User.EmployeeId(), ct);
        return NoContent();
    }
}
