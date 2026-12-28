using System.Security.Claims;
using LuyPOS.Api.Modules.Identity.Application;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Identity.Presentation;

[ApiController]
[Route("api/roles")]
[Authorize(Roles = PermissionCatalog.Owner)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class RolesController(IRoleService service) : ControllerBase
{
    [HttpGet]
    public Task<RoleSummary[]> List(CancellationToken ct) => service.ListAsync(ct);

    [HttpGet("catalog")]
    public Task<CapabilityNode[]> Catalog(CancellationToken ct) => service.CatalogAsync(ct);

    [HttpPut("catalog/order")]
    public async Task<IActionResult> Reorder(MenuOrderRequest request, CancellationToken ct)
    {
        await service.ReorderAsync(request, User.EmployeeId(), User.FindFirstValue("sid")!, ct);
        return NoContent();
    }

    [HttpPost("catalog/enable")]
    public async Task<IActionResult> Enable(EnableCapabilitiesRequest request, CancellationToken ct)
    {
        await service.EnableAsync(request, User.EmployeeId(), User.FindFirstValue("sid")!, ct);
        return NoContent();
    }

    [HttpPost]
    public async Task<ActionResult<RoleSummary>> Create(RoleRequest request, CancellationToken ct)
    {
        var role = await SaveAsync(null, request, ct);
        return StatusCode(StatusCodes.Status201Created, role);
    }

    [HttpPut("{code}")]
    public Task<RoleSummary> Update(string code, RoleRequest request, CancellationToken ct) => SaveAsync(code, request, ct);

    [HttpDelete("{code}")]
    public async Task<IActionResult> Delete(string code, CancellationToken ct)
    {
        await service.DeleteAsync(code, User.EmployeeId(), User.FindFirstValue("sid")!, ct);
        return NoContent();
    }

    private Task<RoleSummary> SaveAsync(string? code, RoleRequest request, CancellationToken ct) =>
        service.SaveAsync(code, request, User.EmployeeId(), User.FindFirstValue("sid")!, ct);
}

[ApiController]
[Route("api/workspace/menu")]
[Authorize]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class WorkspaceMenuController(IRoleService service) : ControllerBase
{
    [HttpGet]
    public Task<CapabilityNode[]> List(CancellationToken ct) => service.CatalogAsync(ct);

    [HttpPut]
    [Authorize(Roles = PermissionCatalog.Owner, Policy = "menu.update")]
    [Authorize(Policy = "menu.view")]
    public async Task<IActionResult> Update(MenuManagementRequest request, CancellationToken ct)
    {
        await service.UpdateMenuAsync(request, User.EmployeeId(), User.FindFirstValue("sid")!, ct);
        return NoContent();
    }
    [HttpGet("options")]
    [Authorize(Roles = PermissionCatalog.Owner, Policy = "menu.view")]
    public MenuManagementOptions Options() => new(WorkspaceRouteCatalog.Routes.Keys.Order().ToArray(), PermissionCatalog.All.Order().ToArray());

    [HttpPost("nodes")]
    [Authorize(Roles = PermissionCatalog.Owner, Policy = "menu.update")]
    [Authorize(Policy = "menu.view")]
    public async Task<ActionResult<long>> CreateNode(MenuNodeRequest request, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, await service.SaveMenuNodeAsync(null, request, User.EmployeeId(), User.FindFirstValue("sid")!, ct));

    [HttpPut("nodes/{id:long}")]
    [Authorize(Roles = PermissionCatalog.Owner, Policy = "menu.update")]
    [Authorize(Policy = "menu.view")]
    public Task<long> UpdateNode(long id, MenuNodeRequest request, CancellationToken ct) =>
        service.SaveMenuNodeAsync(id, request, User.EmployeeId(), User.FindFirstValue("sid")!, ct);

    [HttpDelete("nodes/{id:long}")]
    [Authorize(Roles = PermissionCatalog.Owner, Policy = "menu.update")]
    [Authorize(Policy = "menu.view")]
    public async Task<IActionResult> DeleteNode(long id, CancellationToken ct)
    {
        await service.DeleteMenuNodeAsync(id, User.EmployeeId(), User.FindFirstValue("sid")!, ct);
        return NoContent();
    }
}
