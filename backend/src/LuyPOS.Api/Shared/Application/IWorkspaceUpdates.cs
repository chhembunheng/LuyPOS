namespace LuyPOS.Api.Shared.Application;

public sealed record WorkspaceChange(long? SessionId = null, long[]? StationIds = null,
    bool Orders = false, bool Service = false, bool Tables = false, bool RefreshSessionStations = false, bool Billing = false,
    bool Inventory = false);

public interface IWorkspaceUpdates
{
    Task PublishAsync(WorkspaceChange change);
}
