namespace LuyPOS.Api.Modules.Ordering.Application.Contracts;

public sealed record QueueStation(long Id, string Name, string Kind);
public sealed record QueueItem(long Id, long OrderId, long StationId, string Number, string TableNumber, string Name,
    string? NameKh, string? Variant, int Quantity, string Status, string? Notes, string[] Modifiers,
    DateTime OrderedAt, DateTime? PreparingAt, int? PreparationMinutes);
public sealed record PreparationQueue(QueueStation[] Stations, QueueItem[] Items, DateTime ServerTime);
public sealed record OrderHistoryEntry(long? ItemId, long? EmployeeId, string Status, DateTime? At, string? Reason);
