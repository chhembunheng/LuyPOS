using LuyPOS.Api.Modules.Billing.Domain;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Billing.Application;

public enum TenderDirection { PAYMENT, REFUND }

/// <summary>Confirms tender evidence for a trusted employee operation. A gateway implementation verifies independently.</summary>
public interface IPaymentProvider
{
    Task<string?> ConfirmAsync(TenderDirection direction, TenderMethod method, string currency, decimal amount, string? reference,
        bool staffVerified, CancellationToken ct);
}

public sealed class ManualPaymentProvider : IPaymentProvider
{
    public Task<string?> ConfirmAsync(TenderDirection direction, TenderMethod method, string currency, decimal amount, string? reference,
        bool staffVerified, CancellationToken ct)
    {
        var normalized = string.IsNullOrWhiteSpace(reference) ? null : reference.Trim().ToUpperInvariant();
        if (method is TenderMethod.KHQR or TenderMethod.BANK_TRANSFER && (!staffVerified || normalized is null))
            throw new RequestValidationException(["Verify settlement in the merchant account and enter its transaction reference."]);
        return Task.FromResult(normalized);
    }
}

