using LuyPOS.Api.Modules.Catalog.Application;
using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Catalog.Presentation;

[ApiController]
[Route("api/modifiers")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class ModifierGroupsController(CatalogDefinitionService service) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = "modifier.view")]
    public Task<CatalogPage<ModifierGroupResponse>> List([FromQuery] CatalogListQuery query, CancellationToken ct) =>
        service.GroupsAsync(query, ct);

    [HttpGet("{id:long}")]
    [Authorize(Policy = "modifier.view")]
    public Task<ModifierGroupResponse> Get(long id, CancellationToken ct) => service.GroupAsync(id, ct);

    [HttpPost]
    [Authorize(Policy = "modifier.create")]
    public async Task<ActionResult<ModifierGroupResponse>> Create(ModifierGroupRequest request, CancellationToken ct)
    {
        var item = await service.SaveGroupAsync(null, request, ct);
        return CreatedAtAction(nameof(Get), new { id = item.Id }, item);
    }

    [HttpPut("{id:long}")]
    [Authorize(Policy = "modifier.update")]
    public Task<ModifierGroupResponse> Update(long id, ModifierGroupRequest request, CancellationToken ct) =>
        service.SaveGroupAsync(id, request, ct);

    [HttpDelete("{id:long}")]
    [Authorize(Policy = "modifier.delete")]
    public async Task<IActionResult> Delete(long id, CancellationToken ct)
    {
        await service.RemoveGroupAsync(id, ct);
        return NoContent();
    }

}
