using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Dining.Presentation;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Presentation;
using LuyPOS.Api.Modules.ServiceDesk.Application;
using LuyPOS.Api.Modules.ServiceDesk.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.ServiceDesk.Presentation;

[ApiController]
[Route("api/guest/service-requests")]
[Authorize(AuthenticationSchemes = GuestAuthenticationHandler.SchemeName)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class GuestServiceRequestsController(ServiceDeskService service) : ControllerBase
{
    [HttpGet]
    public Task<ServiceView[]> List(CancellationToken ct) => service.MyRequestsAsync(GuestId, ct);

    [HttpPost]
    public async Task<ActionResult<ServiceReceipt>> Create(CreateServiceRequest request, CancellationToken ct)
    {
        var result = await service.CreateAsync(GuestId, request, ct);
        return result.AlreadyRequested ? Ok(result) : StatusCode(StatusCodes.Status201Created, result);
    }

    private long GuestId => HttpContext.Features.Get<AuthenticatedGuest>()!.GuestId;
}

[ApiController]
[Route("api/service-requests")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class ServiceRequestsController(ServiceDeskService service) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = "service.view")]
    public Task<ServiceView[]> List(CancellationToken ct) => service.QueueAsync(ct);

    [HttpPost("{id:long}/acknowledge")]
    [Authorize(Policy = "service.acknowledge")]
    public Task<IActionResult> Acknowledge(long id, CancellationToken ct) => Change(id, ServiceStatus.ACKNOWLEDGED, ct);

    [HttpPost("{id:long}/complete")]
    [Authorize(Policy = "service.complete")]
    public Task<IActionResult> Complete(long id, CancellationToken ct) => Change(id, ServiceStatus.COMPLETED, ct);

    [HttpPost("{id:long}/cancel")]
    [Authorize(Policy = "service.cancel")]
    public Task<IActionResult> Cancel(long id, CancellationToken ct) => Change(id, ServiceStatus.CANCELLED, ct);

    private async Task<IActionResult> Change(long id, ServiceStatus state, CancellationToken ct)
    {
        await service.ChangeAsync(id, state, User.EmployeeId(), User.IsInRole(PermissionCatalog.Owner), ct);
        return NoContent();
    }
}
