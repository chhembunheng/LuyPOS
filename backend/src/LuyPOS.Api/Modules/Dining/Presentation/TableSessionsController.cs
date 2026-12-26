using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Presentation;
using LuyPOS.Api.Shared.Application;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Dining.Presentation;

[ApiController]
[Route("api/table-sessions")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class TableSessionsController(TableSessionService service, IWorkspaceUpdates updates) : ControllerBase
{
    [HttpGet("{id:long}/ordering-qr")]
    [Authorize(Policy = "table.ordering-qr")]
    public Task<QrResponse> OrderingQr(long id, CancellationToken ct) => service.OrderingQrAsync(id, ct);

    [HttpGet("{id:long}/ordering-qr/png")]
    [Authorize(Policy = "table.ordering-qr")]
    public async Task<IActionResult> OrderingQrPng(long id, CancellationToken ct) =>
        File(await service.OrderingQrPngAsync(id, ct), "image/png");

    [HttpPost("{id:long}/bill")]
    [Authorize(Policy = "table.bill")]
    public Task<SessionResponse> Bill(long id, CancellationToken ct) => PublishAsync(service.BillAsync(id, User.EmployeeId(), ct), id);

    [HttpPost("{id:long}/close")]
    [Authorize(Policy = "table.close")]
    public Task<SessionResponse> Close(long id, CloseSessionRequest request, CancellationToken ct) =>
        PublishAsync(service.CloseAsync(id, request.Cancelled, User.EmployeeId(), ct), id);

    [HttpGet("{id:long}/targets")]
    [Authorize(Policy = "table.targets")]
    public Task<SessionTarget[]> Targets(long id, CancellationToken ct) =>
        service.TargetsAsync(id, User.HasClaim(PermissionCatalog.Claim, "table.transfer"),
            User.HasClaim(PermissionCatalog.Claim, "table.merge"), ct);

    [HttpPost("{id:long}/transfer")]
    [Authorize(Policy = "table.transfer")]
    public Task<SessionResponse> Transfer(long id, TransferRequest request, CancellationToken ct) =>
        PublishAsync(service.TransferAsync(id, request.TableId, User.EmployeeId(), ct), id);

    [HttpPost("{id:long}/merge")]
    [Authorize(Policy = "table.merge")]
    public Task<SessionResponse> Merge(long id, MergeRequest request, CancellationToken ct) =>
        PublishAsync(service.MergeAsync(id, request.TargetSessionId, User.EmployeeId(), ct), request.TargetSessionId);

    private async Task<T> PublishAsync<T>(Task<T> action, long sessionId)
    {
        var value = await action;
        await updates.PublishAsync(new WorkspaceChange(sessionId, Orders: true, Service: true, Tables: true,
            RefreshSessionStations: true));
        return value;
    }
}
