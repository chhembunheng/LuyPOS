using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Finance.Domain;

public enum ExpenseCategory { ELECTRICITY, WATER, RENT, SALARY, INGREDIENTS, TRANSPORTATION, MAINTENANCE, OTHER }
public enum CashKind { IN, OUT, SALE, REFUND, EXPENSE, EXPENSE_REVERSAL }

public sealed class OperatingExpense : AuditableEntity
{
    public long EmployeeId { get; set; }
    public Guid RequestKey { get; set; }
    public string Fingerprint { get; set; } = "";
    public ExpenseCategory Category { get; set; }
    public DateOnly BusinessDay { get; set; }
    public string Currency { get; set; } = "";
    public decimal Amount { get; set; }
    public string Description { get; set; } = "";
    public string? Reference { get; set; }
    public long? ShiftId { get; set; }
    public long? VoidedByUserId { get; set; }
    public DateTime? VoidedAt { get; set; }
    public string? VoidReason { get; set; }
}

public sealed class CashierShift : AuditableEntity
{
    public long EmployeeId { get; set; }
    public string Cashier { get; set; } = "";
    public Guid RequestKey { get; set; }
    public DateTime OpenedAt { get; set; }
    public DateTime? ClosedAt { get; set; }
    public decimal OpeningUsd { get; set; }
    public decimal OpeningKhr { get; set; }
    public decimal? ActualUsd { get; set; }
    public decimal? ActualKhr { get; set; }
    public decimal? ExpectedUsd { get; set; }
    public decimal? ExpectedKhr { get; set; }
    public string? ClosingNote { get; set; }
    public ICollection<CashMovement> Movements { get; set; } = [];

    public decimal Expected(string currency) => (currency == "USD" ? OpeningUsd : OpeningKhr) +
        Movements.Where(x => x.Currency == currency).Sum(x => x.Amount);

    public void Close(decimal usd, decimal khr, string? note, DateTime now)
    {
        if (ClosedAt is not null)
        {
            if (ActualUsd == usd && ActualKhr == khr && ClosingNote == note) return;
            throw new ConflictException("This shift already closed with different counts.");
        }
        ExpectedUsd = Expected("USD");
        ExpectedKhr = Expected("KHR");
        ActualUsd = usd;
        ActualKhr = khr;
        ClosingNote = note;
        ClosedAt = now;
    }
}

public sealed class CashMovement : AuditableEntity
{
    public long ShiftId { get; set; }
    public long EmployeeId { get; set; }
    public Guid? RequestKey { get; set; }
    public long? PaymentId { get; set; }
    public long? RefundId { get; set; }
    public long? ExpenseId { get; set; }
    public CashKind Kind { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "";
    public string? Reason { get; set; }
}

