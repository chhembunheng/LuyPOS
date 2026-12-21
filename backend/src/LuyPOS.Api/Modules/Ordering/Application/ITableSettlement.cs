using LuyPOS.Api.Modules.Ordering.Domain;

namespace LuyPOS.Api.Modules.Ordering.Application;

public sealed record TableSettlement(string Currency, OrderAmounts Amounts, decimal Discount, decimal Paid, decimal Balance);

public interface ITableSettlement
{
    Task<TableSettlement?> SummaryAsync(long sessionId, CancellationToken ct);
}

