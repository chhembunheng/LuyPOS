using LuyPOS.Api.Modules.Ordering.Domain;

namespace LuyPOS.Api.Tests.Unit;

public sealed class PricingRulesTests
{
    [Fact]
    public void Khr_amounts_use_whole_riel_and_round_midpoints_away_from_zero()
    {
        var terms = new PricingTerms("KHR", 4000m, 10m, 5m);
        Assert.Equal(101m, terms.Round(100.50m));
        Assert.Equal(new OrderAmounts(105m, 11m, 5m, 121m), PricingRules.Calculate(terms, 105m));
    }
}
