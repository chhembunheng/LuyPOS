namespace LuyPOS.Api.Modules.Billing.Application;

public interface ICashTenderJournal
{
    // Billing calls this inside the same dining transaction as the tender.
    Task RecordAsync(long employeeId, string currency, decimal amount, long? paymentId, long? refundId, CancellationToken ct);
}

