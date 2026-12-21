using LuyPOS.Api.Modules.Ordering.Domain;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Billing.Domain;

public static class CheckoutMoney
{
    // Keep minor units representable in the browser and exact intermediate products within decimal range.
    public const decimal Limit = 9_000_000_000_000m;

    public static decimal Unit(string currency) => currency == "KHR" ? 1m : 0.01m;

    public static bool Valid(decimal amount, string currency) =>
        amount >= 0 && amount <= Limit && amount % Unit(currency) == 0;

    public static decimal Convert(decimal amount, string basis, string target, decimal rate) =>
        basis == target ? amount : new PricingTerms(target, rate, 0, 0).Round(basis == "USD" ? amount * rate : amount / rate);

    public static decimal RequiredTender(decimal amount, string basis, string tender, decimal rate)
    {
        var unit = Unit(tender);
        var raw = basis == tender ? amount : basis == "USD" ? amount * rate : amount / rate;
        var result = decimal.Ceiling(raw / unit) * unit;
        if (result > Limit) throw new RequestValidationException(["Choose a different tender currency for this amount."]);
        return result;
    }

    public static decimal EqualShare(decimal balance, int parts, string currency) =>
        decimal.Ceiling(balance / Unit(currency) / parts) * Unit(currency);

    public static decimal[] Apportion(decimal total, decimal[] weights, string currency)
    {
        var sum = weights.Sum();
        var terms = new PricingTerms(currency, 1, 0, 0);
        var allocations = new decimal[weights.Length];
        if (sum == 0) return allocations;
        var weight = 0m;
        var previous = 0m;
        for (var index = 0; index < weights.Length; index++)
        {
            weight += weights[index];
            var cumulative = terms.Round(total * weight / sum);
            allocations[index] = cumulative - previous;
            previous = cumulative;
        }
        return allocations;
    }
}

