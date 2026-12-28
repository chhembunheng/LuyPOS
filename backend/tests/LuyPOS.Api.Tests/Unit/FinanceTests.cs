using System.IO.Compression;
using System.Xml.Linq;
using LuyPOS.Api.Modules.Finance.Application;
using LuyPOS.Api.Modules.Finance.Domain;
using LuyPOS.Api.Modules.Finance.Presentation;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Tests.Unit;

public sealed class FinanceTests
{
    [Fact]
    public void Phnom_Penh_business_day_uses_the_correct_utc_boundaries()
    {
        var date = new DateOnly(2026, 7, 1);
        var zone = TimeZoneInfo.FindSystemTimeZoneById("Asia/Phnom_Penh");
        var period = BusinessPeriod.Select(date, date, date, zone);
        Assert.Equal(new DateTime(2026, 6, 30, 17, 0, 0, DateTimeKind.Utc), period.Start);
        Assert.Equal(new DateTime(2026, 7, 1, 17, 0, 0, DateTimeKind.Utc), period.End);
        Assert.Equal(date, period.Day(period.Start));
        Assert.Equal(date.AddDays(-1), period.Day(period.Start.AddSeconds(-1)));
        Assert.Throws<RequestValidationException>(() => BusinessPeriod.Select(date, date.AddDays(-1), date, zone));
    }

    [Fact]
    public void Workbook_encodes_amounts_as_numbers_and_user_text_as_inline_strings()
    {
        var date = new DateOnly(2026, 7, 1);
        var bytes = SpreadsheetReport.Create(new ReportView("Expenses", date, date, "Asia/Phnom_Penh",
            ["Day", "Description", "Amount"], [["2026-07-01", "=SUM(1,2) អាហារ", 2.25m], ["2026-07-01", "2026-07-01", 3m]]));
        using var archive = new ZipArchive(new MemoryStream(bytes));
        using var sheet = archive.GetEntry("xl/worksheets/sheet1.xml")!.Open();
        var xml = XDocument.Load(sheet);
        XNamespace ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        Assert.Null(xml.Descendants(ns + "f").FirstOrDefault());
        Assert.Contains(xml.Descendants(ns + "t"), x => x.Value == "=SUM(1,2) អាហារ");
        Assert.Contains(xml.Descendants(ns + "v"), x => x.Value == "2.25");
        Assert.Contains(xml.Descendants(ns + "c"), x => (string?)x.Attribute("r") == "C4" && x.Element(ns + "v")?.Value == "2.25");
        Assert.Contains(xml.Descendants(ns + "t"), x => x.Value == "01-07-2026 – 01-07-2026 · Asia/Phnom_Penh");
        Assert.Contains(xml.Descendants(ns + "c"), x => (string?)x.Attribute("r") == "A4" &&
            x.Descendants(ns + "t").Any(text => text.Value == "01-07-2026"));
        Assert.Contains(xml.Descendants(ns + "c"), x => (string?)x.Attribute("r") == "B5" &&
            x.Descendants(ns + "t").Any(text => text.Value == "2026-07-01"));
    }
}

