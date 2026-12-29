using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Presentation;
using LuyPOS.Api.Modules.RestaurantSettings.Application;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.RestaurantSettings.Presentation;

[ApiController]
[Route("api/branches")]
[Authorize]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class BranchesController(BranchService service, BranchScope scope) : ControllerBase
{
    [HttpGet("options")]
    public Task<BranchOption[]> Options(CancellationToken ct) =>
        scope.OptionsAsync(User.EmployeeId(), User.ToEmployeeSession().Role, ct);

    [HttpGet]
    [Authorize(Roles = PermissionCatalog.Owner, Policy = "branch.view")]
    public Task<Branch[]> List(CancellationToken ct) => service.ListAsync(ct);

    [HttpPost]
    [Authorize(Roles = PermissionCatalog.Owner, Policy = "branch.create")]
    public async Task<ActionResult<Branch>> Create(BranchRequest request, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, await service.SaveAsync(null, request, User.EmployeeId(), ct));

    [HttpPut("{id:long}")]
    [Authorize(Roles = PermissionCatalog.Owner, Policy = "branch.update")]
    public Task<Branch> Update(long id, BranchRequest request, CancellationToken ct) => service.SaveAsync(id, request, User.EmployeeId(), ct);

    [HttpGet("{id:long}/employees")]
    [Authorize(Roles = PermissionCatalog.Owner, Policy = "branch.assign")]
    public Task<BranchAssignments> Employees(long id, CancellationToken ct) => service.AssignmentsAsync(id, ct);

    [HttpPut("{id:long}/employees")]
    [Authorize(Roles = PermissionCatalog.Owner, Policy = "branch.assign")]
    public Task<BranchAssignments> Assign(long id, BranchAssignmentsRequest request, CancellationToken ct) =>
        service.AssignAsync(id, request, User.EmployeeId(), ct);
}
