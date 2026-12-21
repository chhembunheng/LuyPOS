using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Ordering.Domain;

public sealed record PricingTerms(string Currency, decimal UsdToKhrRate, decimal TaxPercent, decimal ServiceChargePercent)
{
    public decimal Round(decimal amount) => decimal.Round(amount, Currency == "KHR" ? 0 : 2, MidpointRounding.AwayFromZero);
}

public sealed record OrderAmounts(decimal Subtotal, decimal Tax, decimal ServiceCharge, decimal Total);

public static class PricingRules
{
    public static OrderAmounts Calculate(PricingTerms terms, decimal subtotal)
    {
        var tax = terms.Round(subtotal * terms.TaxPercent / 100);
        var service = terms.Round(subtotal * terms.ServiceChargePercent / 100);
        var total = subtotal + tax + service;
        if (!CatalogRules.ValidMoney(total))
            throw new RequestValidationException(["The order total exceeds the supported amount."]);

        return new OrderAmounts(subtotal, tax, service, total);
    }
}
