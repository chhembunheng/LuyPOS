using System.Collections.Concurrent;
using System.Globalization;
using System.Security.Claims;
using Microsoft.AspNetCore.SignalR;

namespace LuyPOS.Api.Infrastructure.Realtime;

public sealed class WorkspaceSubscriptions
{
    internal ConcurrentDictionary<string, WorkspaceSubscriber> Subscribers { get; } = new();
    internal SemaphoreSlim Gate { get; } = new(1);
}

internal sealed record WorkspaceSubscriber(long Id, string? EmployeeSession, DateTime? ExpiresAt, long BranchId)
{
    public HashSet<string> Channels { get; } = [];
}

public sealed class WorkspaceHub(WorkspaceSubscriptions subscriptions) : Hub
{
    public override async Task OnConnectedAsync()
    {
        var user = Context.User!;
        if (!long.TryParse(user.FindFirstValue("branch_id"), out var branchId))
        {
            Context.Abort();
            return;
        }
        if (long.TryParse(user.FindFirstValue("guest_id"), out var guest))
            subscriptions.Subscribers.TryAdd(Context.ConnectionId, new WorkspaceSubscriber(guest, null, null, branchId));
        else if (long.TryParse(user.FindFirstValue("user_id"), out var employee) &&
            user.FindFirstValue("sid") is { } sid && long.TryParse(user.FindFirstValue("exp"), NumberStyles.None, CultureInfo.InvariantCulture, out var expiry))
            subscriptions.Subscribers.TryAdd(Context.ConnectionId, new WorkspaceSubscriber(employee, sid, DateTimeOffset.FromUnixTimeSeconds(expiry).UtcDateTime, branchId));
        else
            Context.Abort();
        await base.OnConnectedAsync();
    }

    public override Task OnDisconnectedAsync(Exception? exception)
    {
        subscriptions.Subscribers.TryRemove(Context.ConnectionId, out _);
        return base.OnDisconnectedAsync(exception);
    }
}
