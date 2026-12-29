using System.ComponentModel.DataAnnotations;
using LuyPOS.Api.Modules.Finance.Application;

namespace LuyPOS.Api.Tests.Unit;

public sealed class ReportQueryTests
{
    [Theory]
    [InlineData("payment-methods", "report.revenue")]
    [InlineData("order-value", "report.revenue")]
    [InlineData("expense-categories", "expense.view")]
    [InlineData("expense-days", "expense.view")]
    [InlineData("low-stock", "inventory.view")]
    public void Expanded_report_types_are_validated_with_their_real_permissions(string kind, string permission)
    {
        var request = new ReportQuery { Kind = kind };
        Assert.True(Validator.TryValidateObject(request, new ValidationContext(request), [], true));
        Assert.Equal(permission, ReportCatalog.RequiredPermissions[kind]);
    }

    [Fact]
    public void Every_registered_report_type_is_accepted_and_unknown_types_are_rejected()
    {
        foreach (var kind in ReportCatalog.RequiredPermissions.Keys)
        {
            var request = new ReportQuery { Kind = kind, Group = "week" };
            Assert.True(Validator.TryValidateObject(request, new ValidationContext(request), [], true), kind);
        }
        var invalid = new ReportQuery { Kind = "not-a-report" };
        Assert.False(Validator.TryValidateObject(invalid, new ValidationContext(invalid), [], true));
        var invalidGroup = new ReportQuery { Kind = "sales", Group = "year" };
        Assert.False(Validator.TryValidateObject(invalidGroup, new ValidationContext(invalidGroup), [], true));
    }
}
