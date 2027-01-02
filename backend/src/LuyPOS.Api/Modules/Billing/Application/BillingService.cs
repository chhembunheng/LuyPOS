using LuyPOS.Api.Modules.Billing.Domain;
using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Ordering.Domain;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Billing.Application;

public sealed class BillingService(IBillingRepository repository, IDiningRepository dining, ISessionServiceRequests serviceRequests,
    IPaymentProvider provider, ICashTenderJournal journal, IWorkspaceUpdates updates, TimeProvider clock)
{
    public async Task<InvoiceView> GetAsync(long id, CancellationToken ct) =>
        await ViewAsync(await FindAsync(id, false, ct), ct);

    public async Task<InvoiceView?> ForSessionAsync(long id, CancellationToken ct)
    {
        var invoice = await repository.ForSessionAsync(id, false, ct);
        return invoice is null ? null : await ViewAsync(invoice, ct);
    }

    public async Task<InvoicePage> ListAsync(int page, CancellationToken ct, string? search = null)
    {
        var result = await repository.ListAsync(page, ct, search);
        return new InvoicePage(result.Items.Select(x => new InvoiceListItem(x.Id, Number(x.Id), x.TableNumber, x.Currency,
            x.Total, x.Balance, x.State, x.CreatedAt, x.CheckedOutAt)).ToArray(), page, result.Total);
    }

    public async Task<InvoiceView> IssueAsync(long sessionId, IssueInvoiceRequest request, EmployeeSession employee, CancellationToken ct)
    {
        var reason = Optional(request.DiscountReason);
        if (request.DiscountPercent is < 0 or > 100 || (request.DiscountPercent.HasValue && request.Discount != 0))
            throw new RequestValidationException(["Choose a fixed discount or a percentage from 0 to 100."]);
        if ((request.Discount != 0 || request.DiscountPercent > 0) && !employee.Permissions.Contains("discount.apply"))
            throw new ForbiddenException();
        if ((request.Discount > 0 || request.DiscountPercent > 0) && reason is null)
            throw new RequestValidationException(["Enter a reason for the discount."]);

        var (invoice, created) = await dining.WriteAsync(async () =>
        {
            var existing = await repository.ForSessionAsync(sessionId, true, ct);
            if (existing is not null)
            {
                var requested = DiscountAmount(request, existing.Subtotal, existing.Currency);
                if (requested != existing.Discount || (requested > 0 && reason != existing.DiscountReason))
                    throw new ConflictException("An invoice already exists with different pricing for this table.");
                return (existing, false);
            }
            var session = await FindSessionAsync(sessionId, ct);
            if (!session.IsActive)
                throw new ConflictException("This session has already ended.");
            var orders = await repository.OrdersAsync(sessionId, false, ct);
            if (orders.Length == 0)
                throw new ConflictException("There are no chargeable orders for this table.");
            EnsureServed(orders);
            var settings = await repository.SettingsAsync(ct);
            var totalSubtotal = orders.Sum(x => x.AdjustedSubtotal ?? x.Subtotal);
            var terms = orders[0];
            if (!CheckoutMoney.Valid(totalSubtotal, terms.Currency))
                throw new ConflictException("The invoice subtotal exceeds the supported amount.");
            var discount = DiscountAmount(request, totalSubtotal, terms.Currency);
            if (!CheckoutMoney.Valid(discount, terms.Currency) || discount > totalSubtotal)
                throw new RequestValidationException(["Enter a valid discount within the subtotal using the invoice currency."]);
            var draft = new Invoice
            {
                TableSessionId = session.Id, IssuedByUserId = employee.Id, Cashier = employee.Username,
                TableNumber = session.Number, Currency = terms.Currency, UsdToKhrRate = terms.UsdToKhrRate,
                Brand = new ReceiptBrand(settings.NameEn, settings.NameKh, settings.LogoUrl, settings.Address,
                    settings.Phone, settings.ReceiptHeader, settings.ReceiptFooter, settings.TimeZone),
                Discount = discount, DiscountReason = discount == 0 ? null : reason
            };
            Snapshot(draft, orders);
            if (!CheckoutMoney.Valid(draft.Total, draft.Currency))
                throw new ConflictException("The invoice total exceeds the supported amount.");

            session.Status = TableSessionStatus.BILL_REQUESTED;
            repository.Add(draft);
            await dining.SaveAsync(ct);
            dining.Audit(employee.Id, "invoice.issue", "invoice_id", draft.Id);
            await dining.SaveAsync(ct);
            return (draft, true);
        }, ct);

        if (created) await PublishAsync(invoice);
        return await ViewAsync(invoice, ct);
    }

    private static decimal DiscountAmount(IssueInvoiceRequest request, decimal subtotal, string currency) =>
        request.DiscountPercent is { } percent
            ? new PricingTerms(currency, 1, 0, 0).Round(subtotal * percent / 100)
            : request.Discount;

    public async Task<PaymentResult> PayAsync(long id, RecordPaymentRequest request, EmployeeSession employee, CancellationToken ct)
    {
        RequireKey(request.RequestKey);
        if (!Enum.TryParse<TenderMethod>(request.Method, out var method) || method.ToString() != request.Method)
            throw new RequestValidationException(["Choose a supported payment method."]);
        if (method == TenderMethod.KHQR && !employee.Permissions.Contains(PermissionCatalog.ManualKhqr))
            throw new ForbiddenException();
        if (method is TenderMethod.KHQR or TenderMethod.BANK_TRANSFER && request.Amount is null)
            throw new RequestValidationException(["Enter the exact amount verified in the merchant account."]);
        var itemIds = request.ItemIds?.Distinct().Order().ToArray() ?? [];
        var fingerprint = RequestFingerprint.Create(request with { ItemIds = itemIds, Reference = Reference(request.Reference) });
        var (invoice, payment, replayed) = await dining.WriteAsync(async () =>
        {
            var bill = await FindAsync(id, true, ct);
            var previous = bill.Payments.SingleOrDefault(p => p.RequestKey == request.RequestKey);
            if (previous is not null)
            {
                if (previous.RequestFingerprint != fingerprint)
                    throw new ConflictException("This payment key already belongs to different payment details.");
                return (bill, previous, true);
            }
            if (bill.CheckedOutAt.HasValue || bill.Balance <= 0)
                throw new ConflictException("This invoice has no payable balance.");
            if (!(await repository.SettingsAsync(ct)).PaymentMethods.Contains(request.Method))
                throw new ConflictException("This payment method is currently disabled.");

            var selected = SelectItems(bill, request, itemIds);
            var available = selected.Select(x => (x.Id, Balance: bill.Remaining(x.Id))).ToArray();
            var limit = available.Sum(x => x.Balance);
            var share = request.EqualParts is { } parts ? CheckoutMoney.EqualShare(limit, parts, bill.Currency) : limit;
            var amount = request.Amount ?? share;
            if (!CheckoutMoney.Valid(amount, bill.Currency) || amount <= 0 || amount > share)
                throw new RequestValidationException(["Enter a positive payment within the selected balance and currency precision."]);
            var cash = method is TenderMethod.CASH_USD or TenderMethod.CASH_KHR;
            var tender = cash ? (method == TenderMethod.CASH_USD ? "USD" : "KHR") : bill.Currency;
            var due = CheckoutMoney.RequiredTender(amount, bill.Currency, tender, bill.UsdToKhrRate);
            var received = cash ? request.Received ?? 0 : due;
            if ((!cash && request.Received.HasValue) || !CheckoutMoney.Valid(received, tender) || received < due)
                throw new RequestValidationException(["Enter enough cash using the tender currency precision. Electronic tenders must match the payment amount."]);
            var reference = await provider.ConfirmAsync(TenderDirection.PAYMENT, method, tender, due, request.Reference, request.Verified, ct);
            if (method is TenderMethod.KHQR or TenderMethod.BANK_TRANSFER && reference is not null &&
                (await repository.ReferenceUsedAsync(method, reference, ct) || await repository.RefundReferenceUsedAsync(method, reference, ct)))
                throw new ConflictException("This transaction reference has already been recorded.");

            var entry = new Payment
            {
                EmployeeId = employee.Id, Cashier = employee.Username, RequestKey = request.RequestKey,
                RequestFingerprint = fingerprint, Amount = amount, TenderCurrency = tender, Method = method,
                Status = PaymentStatus.SUCCESS, Received = received, Change = received - due, Reference = reference,
                Allocations = Allocate(available, amount, (item, used) => new PaymentAllocation { InvoiceItemId = item, Amount = used })
            };
            bill.Payments.Add(entry);
            await dining.SaveAsync(ct);
            if (cash) await journal.RecordAsync(employee.Id, tender, due, entry.Id, null, ct);
            dining.Audit(employee.Id, "payment.record", "payment_id", entry.Id);
            if (bill.Balance == 0 && employee.Permissions.Contains("table.close"))
                await CompleteCheckoutAsync(bill, employee.Id, ct);
            await dining.SaveAsync(ct);
            return (bill, entry, false);
        }, ct);

        if (!replayed) await PublishAsync(invoice);
        return new PaymentResult(await ViewAsync(invoice, ct), ToPayment(payment), replayed);
    }

    public async Task<RefundResult> RefundAsync(long id, long paymentId, RecordRefundRequest request, EmployeeSession employee, CancellationToken ct)
    {
        RequireKey(request.RequestKey);
        var reason = Optional(request.Reason) ?? throw new RequestValidationException(["Enter a refund reason."]);
        var reference = Reference(request.Reference);
        var (invoice, refund, replayed) = await dining.WriteAsync(async () =>
        {
            var bill = await FindAsync(id, true, ct);
            var payment = FindPaidTender(bill, paymentId);
            var previous = payment.Refunds.SingleOrDefault(r => r.RequestKey == request.RequestKey);
            if (previous is not null)
            {
                if (previous.Amount != request.Amount || previous.Reason != reason || previous.Reference != reference ||
                    request.ExpectedTenderAmount is { } expected && expected != previous.TenderAmount)
                    throw new ConflictException("This refund key already belongs to different refund details.");
                return (bill, previous, true);
            }

            var tenderAmount = CalculateRefund(bill, payment, request.Amount);
            if (request.ExpectedTenderAmount != tenderAmount)
                throw new ConflictException("Review the current refund amount before recording the refund.");
            if (payment.Method is TenderMethod.KHQR or TenderMethod.BANK_TRANSFER)
            {
                reference = await provider.ConfirmAsync(TenderDirection.REFUND, payment.Method, payment.TenderCurrency, tenderAmount,
                    reference, request.Verified, ct);
                if (await repository.RefundReferenceUsedAsync(payment.Method, reference!, ct) ||
                    await repository.ReferenceUsedAsync(payment.Method, reference!, ct))
                    throw new ConflictException("This transaction reference has already been recorded.");
            }
            var refundable = payment.Allocations.OrderByDescending(x => x.Id).Select(a =>
                (a.InvoiceItemId, a.Amount - payment.Refunds.SelectMany(r => r.Allocations)
                    .Where(r => r.InvoiceItemId == a.InvoiceItemId).Sum(r => r.Amount))).ToArray();
            var entry = new Refund
            {
                EmployeeId = employee.Id, Cashier = employee.Username, RequestKey = request.RequestKey,
                Amount = request.Amount, TenderAmount = tenderAmount, Reason = reason, Reference = reference,
                Allocations = Allocate(refundable, request.Amount, (item, used) => new RefundAllocation { InvoiceItemId = item, Amount = used })
            };
            payment.Refunds.Add(entry);
            await dining.SaveAsync(ct);
            if (payment.Method is TenderMethod.CASH_USD or TenderMethod.CASH_KHR)
                await journal.RecordAsync(employee.Id, payment.TenderCurrency, -tenderAmount, null, entry.Id, ct);
            dining.Audit(employee.Id, "payment.refund", "refund_id", entry.Id);
            await dining.SaveAsync(ct);
            return (bill, entry, false);
        }, ct);

        if (!replayed) await PublishAsync(invoice);
        return new RefundResult(await ViewAsync(invoice, ct), ToRefund(refund), replayed);
    }

    public async Task<RefundQuote> RefundQuoteAsync(long id, long paymentId, decimal amount, CancellationToken ct)
    {
        var bill = await FindAsync(id, false, ct);
        var payment = FindPaidTender(bill, paymentId);
        return new RefundQuote(amount, CalculateRefund(bill, payment, amount), payment.TenderCurrency);
    }

    private static Payment FindPaidTender(Invoice invoice, long paymentId) =>
        invoice.Payments.SingleOrDefault(x => x.Id == paymentId && x.Status == PaymentStatus.SUCCESS)
            ?? throw new NotFoundException("Payment was not found.");

    private static decimal CalculateRefund(Invoice bill, Payment payment, decimal amount)
    {
        var refunded = payment.Refunds.Sum(x => x.Amount);
        if (!CheckoutMoney.Valid(amount, bill.Currency) || amount <= 0 || amount > payment.Amount - refunded)
            throw new RequestValidationException(["Enter a positive refund within the remaining amount of this payment."]);
        var settled = payment.Received - payment.Change;
        var priorTender = payment.Refunds.Sum(x => x.TenderAmount);
        var tender = new PricingTerms(payment.TenderCurrency, 1, 0, 0)
            .Round(settled * (refunded + amount) / payment.Amount) - priorTender;
        if (tender <= 0)
            throw new RequestValidationException(["This refund is below the smallest unit of the original tender."]);
        return tender;
    }

    public async Task<InvoiceView> CheckoutAsync(long id, EmployeeSession employee, CancellationToken ct)
    {
        var invoice = await dining.WriteAsync(async () =>
        {
            var bill = await FindAsync(id, true, ct);
            if (bill.CheckedOutAt.HasValue) return bill;
            await CompleteCheckoutAsync(bill, employee.Id, ct);
            await dining.SaveAsync(ct);
            return bill;
        }, ct);
        await PublishAsync(invoice);
        return await ViewAsync(invoice, ct);
    }

    private async Task CompleteCheckoutAsync(Invoice bill, long actorId, CancellationToken ct)
    {
        var session = await FindSessionAsync(bill.TableSessionId, ct);
        if (!session.IsActive || bill.Balance != 0)
            throw new ConflictException("Settle the outstanding balance before checking out this table.");
        var orders = await repository.OrdersAsync(session.Id, true, ct);
        EnsureServed(orders);
        if (!orders.Select(o => o.Id).ToHashSet().SetEquals(bill.Items.Select(i => i.OrderId)))
            throw new ConflictException("The invoice does not match the served orders at this table.");
        foreach (var order in orders)
        {
            order.Status = OrderStatus.COMPLETED;
            order.Record(OrderStatus.COMPLETED, actorId);
        }
        var now = clock.GetUtcNow().UtcDateTime;
        bill.CheckedOutAt = now;
        bill.CheckedOutByUserId = actorId;
        await serviceRequests.CloseAsync(session.Id, actorId, ct);
        session.Finish(TableSessionStatus.CLOSED, now, actorId);
        if (session.Table is not null) session.Table.IdleState = IdleTableState.AVAILABLE;
        dining.Audit(actorId, "invoice.checkout", "invoice_id", bill.Id);
    }

    private static void Snapshot(Invoice bill, GuestOrder[] orders)
    {
        var entries = orders.SelectMany(order => order.Items.Where(item => item.Status == OrderStatus.SERVED)
            .Select(item => (Order: order, Item: item))).ToArray();
        var discounts = CheckoutMoney.Apportion(bill.Discount, entries.Select(x => x.Item.LineTotal).ToArray(), bill.Currency);
        foreach (var (entry, index) in entries.Select((value, index) => (value, index)))
        {
            bill.Items.Add(new InvoiceItem
            {
                OrderId = entry.Order.Id, OrderItemId = entry.Item.Id, Name = entry.Item.Name, NameKh = entry.Item.NameKh,
                Variant = entry.Item.VariantName, VariantKh = entry.Item.VariantNameKh,
                Modifiers = entry.Item.Modifiers.Select(x => x.NameKh is { } km ? $"{x.Name} / {km}" : x.Name).ToArray(),
                Quantity = entry.Item.Quantity, UnitPrice = entry.Item.ChargedUnitPrice,
                Subtotal = entry.Item.LineTotal, Discount = discounts[index]
            });
        }
        foreach (var order in orders)
        {
            var lines = bill.Items.Where(x => x.OrderId == order.Id).ToArray();
            var weights = lines.Select(x => x.Subtotal - x.Discount).ToArray();
            var terms = new PricingTerms(order.Currency, order.UsdToKhrRate, order.TaxPercent, order.ServiceChargePercent);
            var amounts = PricingRules.Calculate(terms, weights.Sum());
            var taxes = CheckoutMoney.Apportion(amounts.Tax, weights, bill.Currency);
            var fees = CheckoutMoney.Apportion(amounts.ServiceCharge, weights, bill.Currency);
            for (var index = 0; index < lines.Length; index++)
            {
                lines[index].Tax = taxes[index];
                lines[index].ServiceCharge = fees[index];
                lines[index].Total = weights[index] + taxes[index] + fees[index];
            }
        }
        bill.Subtotal = bill.Items.Sum(x => x.Subtotal);
        bill.Tax = bill.Items.Sum(x => x.Tax);
        bill.ServiceCharge = bill.Items.Sum(x => x.ServiceCharge);
        bill.Total = bill.Items.Sum(x => x.Total);
    }

    private static InvoiceItem[] SelectItems(Invoice bill, RecordPaymentRequest request, long[] ids)
    {
        var selected = request.Scope switch
        {
            "TABLE" when ids.Length == 0 && request.OrderId is null => bill.Items,
            "ITEMS" when ids.Length > 0 && request.OrderId is null && request.EqualParts is null =>
                bill.Items.Where(x => ids.Contains(x.Id)).ToArray(),
            "ORDER" when ids.Length == 0 && request.OrderId > 0 && request.EqualParts is null =>
                bill.Items.Where(x => x.OrderId == request.OrderId).ToArray(),
            _ => throw new RequestValidationException(["Choose the table, one order, or specific invoice items."])
        };
        if (selected.Count == 0 || (request.Scope == "ITEMS" && selected.Count != ids.Length))
            throw new RequestValidationException(["The selection does not belong to this invoice."]);
        return selected.OrderBy(x => x.Id).ToArray();
    }

    private static T[] Allocate<T>((long Id, decimal Balance)[] rows, decimal amount, Func<long, decimal, T> create)
    {
        var allocations = new List<T>();
        foreach (var row in rows.Where(x => x.Balance > 0))
        {
            if (amount == 0) break;
            var used = Math.Min(row.Balance, amount);
            allocations.Add(create(row.Id, used));
            amount -= used;
        }
        if (amount != 0) throw new ConflictException("The allocation balance changed. Reload the invoice.");
        return allocations.ToArray();
    }

    private static void EnsureServed(GuestOrder[] orders)
    {
        if (orders.Any(x => x.Status != OrderStatus.SERVED))
            throw new ConflictException("Serve, reject, or cancel the remaining active orders before checkout.");
    }

    private async Task<Invoice> FindAsync(long id, bool track, CancellationToken ct) =>
        await repository.InvoiceAsync(id, track, ct) ?? throw new NotFoundException("Invoice was not found.");

    private async Task<TableSession> FindSessionAsync(long id, CancellationToken ct) =>
        await dining.SessionAsync(id, clock.GetUtcNow().UtcDateTime, ct) ?? throw new NotFoundException("Table session was not found.");

    private Task PublishAsync(Invoice x) => updates.PublishAsync(new WorkspaceChange(x.TableSessionId,
        Orders: true, Tables: true, Service: true, Billing: true));

    private async Task<InvoiceView> ViewAsync(Invoice x, CancellationToken ct)
    {
        var settings = await repository.SettingsAsync(ct);
        return new InvoiceView(x.Id, Number(x.Id), x.TableSessionId, x.TableNumber, x.Currency, x.UsdToKhrRate,
            x.Brand, x.Cashier, x.CreatedAt, x.CheckedOutAt, x.Subtotal, x.Discount, x.DiscountReason, x.Tax,
            x.ServiceCharge, x.Total, CheckoutMoney.Convert(x.Total, x.Currency, "USD", x.UsdToKhrRate),
            CheckoutMoney.Convert(x.Total, x.Currency, "KHR", x.UsdToKhrRate), x.NetPaid, x.Reversed, x.Balance, x.State,
            x.Items.OrderBy(i => i.Id).Select(i => new InvoiceLine(i.Id, i.OrderId, i.Name, i.NameKh, i.Variant,
                i.VariantKh, i.Modifiers, i.Quantity, i.UnitPrice, i.Subtotal, i.Discount, i.Tax, i.ServiceCharge, i.Total,
                x.CheckedOutAt.HasValue ? 0 : x.Remaining(i.Id))).ToArray(),
            x.Payments.OrderBy(p => p.Id).Select(ToPayment).ToArray(), settings.PaymentMethods, settings.ReceiptPaperWidth);
    }

    private static PaymentView ToPayment(Payment p) => new(p.Id, p.Method.ToString(), p.Status.ToString(), p.Amount,
        p.TenderCurrency, p.Received, p.Change, p.Reference, p.Cashier, p.CreatedAt, p.Amount - p.Refunds.Sum(x => x.Amount),
        p.Allocations.OrderBy(a => a.Id).Select(a => new AllocationView(a.InvoiceItemId, a.Amount)).ToArray(),
        p.Refunds.OrderBy(x => x.Id).Select(ToRefund).ToArray());

    private static RefundView ToRefund(Refund r) =>
        new(r.Id, r.Amount, r.TenderAmount, r.Cashier, r.Reason, r.Reference, r.CreatedAt,
            r.Allocations.OrderBy(a => a.Id).Select(a => new AllocationView(a.InvoiceItemId, a.Amount)).ToArray());

    private static void RequireKey(Guid key)
    {
        if (key == Guid.Empty) throw new RequestValidationException(["A nonempty request key is required."]);
    }

    private static string Number(long id) => $"INV-{id:D8}";
    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    private static string? Reference(string? value) => Optional(value)?.ToUpperInvariant();
}

