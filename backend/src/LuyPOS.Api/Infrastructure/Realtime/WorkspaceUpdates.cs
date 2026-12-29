using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Identity.Application;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Ordering.Application;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.RestaurantSettings.Application;
using Microsoft.AspNetCore.SignalR;

namespace LuyPOS.Api.Infrastructure.Realtime;

public sealed class WorkspaceUpdates(WorkspaceSubscriptions subscriptions, IHubContext<WorkspaceHub> hub,
    IServiceScopeFactory scopes, TimeProvider clock, ILogger<WorkspaceUpdates> logger, LuyPosDbContext current) : IWorkspaceUpdates
{
    public async Task PublishAsync(WorkspaceChange change)
    {
        if (subscriptions.Subscribers.IsEmpty) return;
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(4));
        try
        {
            await subscriptions.Gate.WaitAsync(timeout.Token);
            try
            {
                using var scope = scopes.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<LuyPosDbContext>();
                var branchId = current.ActiveBranchId;
                db.ActiveBranchId = branchId;
                var branches = scope.ServiceProvider.GetRequiredService<BranchScope>();
                var auth = scope.ServiceProvider.GetRequiredService<IAuthRepository>();
                var dining = scope.ServiceProvider.GetRequiredService<IDiningRepository>();
                var prep = scope.ServiceProvider.GetRequiredService<IFulfillmentRepository>();
                if (change.RefreshSessionStations && change.SessionId is { } sessionId)
                {
                    var orders = scope.ServiceProvider.GetRequiredService<ITableOrders>();
                    change = change with { StationIds = await orders.StationsAsync(sessionId, timeout.Token) };
                }
                var channels = Channels(change);
                if (channels.Count == 0) return;
                var now = clock.GetUtcNow().UtcDateTime;
                foreach (var (id, subscriber) in subscriptions.Subscribers)
                {
                    if (subscriber.BranchId != branchId) continue;
                    var allowed = new HashSet<string>();
                    if (subscriber.EmployeeSession == null)
                    {
                        if (change.SessionId is { } session &&
                            (await dining.ActiveGuestAsync(subscriber.Id, now, timeout.Token))?.TableSessionId == session)
                            allowed.Add($"session:{session}");
                    }
                    else if (subscriber.ExpiresAt > now &&
                        await auth.GetEmployeeAsync(subscriber.Id, subscriber.EmployeeSession, timeout.Token) is { } staff &&
                        await branches.CanAccessAsync(staff.Id, staff.Role, branchId, timeout.Token))
                    {
                        if (change.Orders && (staff.Permissions.Contains("order.view") || staff.Permissions.Contains("order.serve"))) allowed.Add("orders");
                        if (change.Service && staff.Permissions.Contains("service.view")) allowed.Add("service");
                        if (change.Tables && staff.Permissions.Contains("table.view")) allowed.Add("tables");
                        if (change.Billing && staff.Permissions.Contains("payment.view")) allowed.Add("billing");
                        if (change.Inventory && staff.Permissions.Contains("inventory.view")) allowed.Add("inventory");
                        if (change.StationIds is { Length: > 0 } stations)
                        {
                            foreach (var bar in new[] { false, true })
                            {
                                if (!staff.Permissions.Contains(bar ? "bar.view" : "kitchen.view")) continue;
                                var assigned = await prep.StationsAsync(staff.Role == PermissionCatalog.Owner || staff.Permissions.Contains("station.assign")
                                    ? null : staff.Id, bar, timeout.Token);
                                foreach (var station in assigned.Where(x => stations.Contains(x.Id))) allowed.Add($"station:{station.Id}");
                            }
                        }
                    }
                    foreach (var channel in channels)
                    {
                        var scopedChannel = $"branch:{branchId}:{channel}";
                        if (allowed.Contains(channel))
                        {
                            if (!subscriber.Channels.Contains(scopedChannel))
                            {
                                await hub.Groups.AddToGroupAsync(id, scopedChannel, timeout.Token);
                                subscriber.Channels.Add(scopedChannel);
                            }
                        }
                        else if (subscriber.Channels.Contains(scopedChannel))
                        {
                            await hub.Groups.RemoveFromGroupAsync(id, scopedChannel, timeout.Token);
                            subscriber.Channels.Remove(scopedChannel);
                        }
                    }
                }
                await hub.Clients.Groups(channels.Select(channel => $"branch:{branchId}:{channel}").ToArray()).SendAsync("WorkspaceChanged", timeout.Token);
            }
            finally { subscriptions.Gate.Release(); }
        }
        catch (Exception ex)
        {
            logger.LogWarning("Workspace update was delayed ({ErrorType}). The API state remains available.", ex.GetType().Name);
        }
    }

    private static List<string> Channels(WorkspaceChange change)
    {
        var result = new List<string>();
        if (change.SessionId is { } session) result.Add($"session:{session}");
        if (change.Orders) result.Add("orders");
        if (change.Service) result.Add("service");
        if (change.Tables) result.Add("tables");
        if (change.Billing) result.Add("billing");
        if (change.Inventory) result.Add("inventory");
        if (change.StationIds is not null) result.AddRange(change.StationIds.Select(id => $"station:{id}"));
        return result;
    }
}
