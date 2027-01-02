using LuyPOS.Api.Modules.Identity.Application;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Shared.Domain;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Identity.Presentation;

[ApiController]
[Route("api/employees")]
[Authorize]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class EmployeesController(IEmployeeService service, IRoleService roles) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = "staff.view")]
    public Task<EmployeePage> List(CancellationToken ct, [StringLength(100)] string? search = null,
        [Range(1, 1000000)] int page = 1, [Range(1, 100)] int pageSize = 25) =>
        service.ListAsync(search, page, pageSize, User.IsInRole(PermissionCatalog.Owner), ct);

    [HttpGet("permissions")]
    [Authorize(Roles = PermissionCatalog.Owner)]
    public async Task<IActionResult> Permissions(CancellationToken ct)
    {
        var available = User.ToEmployeeSession().Permissions.Where(CapabilityTree.IsAssignable).ToHashSet();
        return Ok(new
        {
            Permissions = available.Order(),
            Presets = PermissionCatalog.Presets.ToDictionary(x => x.Key, x => x.Value.Where(available.Contains).ToArray()),
            Roles = (await roles.ListAsync(ct)).Select(role => new RoleOption(role.Code, role.Name, role.NameKh))
        });
    }

    [HttpPost]
    [Authorize(Roles = PermissionCatalog.Owner)]
    public async Task<ActionResult<EmployeeResponse>> Create(EmployeeCreateRequest request, CancellationToken ct)
    {
        var employee = await service.CreateAsync(request, User.EmployeeId(), SessionId, ct);
        return StatusCode(StatusCodes.Status201Created, employee);
    }

    [HttpPut("{id:long}")]
    [Authorize(Policy = "staff.update")]
    public Task<EmployeeResponse> Update(long id, EmployeeProfileRequest request, CancellationToken ct) =>
        service.UpdateAsync(id, request, User.EmployeeId(), SessionId, ct);

    [HttpPut("{id:long}/access")]
    [Authorize(Roles = PermissionCatalog.Owner)]
    public Task<EmployeeResponse> UpdateAccess(long id, EmployeeAccessRequest request, CancellationToken ct) =>
        service.UpdateAccessAsync(id, request, User.EmployeeId(), SessionId, ct);

    [HttpPut("{id:long}/status")]
    [Authorize(Policy = "staff.status")]
    public Task<EmployeeResponse> SetStatus(long id, EmployeeStatusRequest request, CancellationToken ct) =>
        service.SetStatusAsync(id, request.Enabled ?? throw new RequestValidationException(["Enabled is required."]),
            User.EmployeeId(), SessionId, ct);

    private string SessionId => User.FindFirstValue("sid")!;
}
