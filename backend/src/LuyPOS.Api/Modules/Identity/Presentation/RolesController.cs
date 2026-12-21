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

    private Task<RoleSummary> SaveAsync(string? code, RoleRequest request, CancellationToken ct) =>
        service.SaveAsync(code, request, User.EmployeeId(), User.FindFirstValue("sid")!, ct);
}
