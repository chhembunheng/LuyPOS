using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Text.RegularExpressions;
using System.Xml;
using LuyPOS.Api.Modules.Finance.Application;

namespace LuyPOS.Api.Modules.Finance.Presentation;

public static partial class SpreadsheetReport
{
    private const string SheetNamespace = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

    public static byte[] Create(ReportView report)
    {
        using var buffer = new MemoryStream();
        using (var archive = new ZipArchive(buffer, ZipArchiveMode.Create, leaveOpen: true))
        {
            Write(archive, "[Content_Types].xml", """
                <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
                  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
                  <Default Extension="xml" ContentType="application/xml"/>
                  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
                  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
                </Types>
                """);
            Write(archive, "_rels/.rels", """
                <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
                </Relationships>
                """);
            Write(archive, "xl/workbook.xml", """
                <workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
                  <sheets><sheet name="Report" sheetId="1" r:id="rId1"/></sheets>
                </workbook>
                """);
            Write(archive, "xl/_rels/workbook.xml.rels", """
                <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
                </Relationships>
                """);
            using var stream = archive.CreateEntry("xl/worksheets/sheet1.xml").Open();
            using var writer = XmlWriter.Create(stream, new XmlWriterSettings { Encoding = new UTF8Encoding(false) });
            writer.WriteStartElement("worksheet", SheetNamespace);
            writer.WriteStartElement("sheetData", SheetNamespace);
            var rowNumber = 1;
            WriteRow(writer, rowNumber++, [report.Title]);
            var from = report.From.ToString("dd-MM-yyyy", CultureInfo.InvariantCulture);
            var to = report.To.ToString("dd-MM-yyyy", CultureInfo.InvariantCulture);
            WriteRow(writer, rowNumber++, [$"{from} – {to} · {report.TimeZone}"]);
            if (report.Note is not null) WriteRow(writer, rowNumber++, [report.Note]);
            WriteRow(writer, rowNumber++, report.Columns);
            foreach (var row in report.Rows)
                WriteRow(writer, rowNumber++, row.Select((value, index) => FormatReportValue(report.Columns.ElementAtOrDefault(index), value)));
            writer.WriteEndElement();
            writer.WriteEndElement();
        }
        return buffer.ToArray();
    }

    private static object? FormatReportValue(string? column, object? value)
    {
        if (column is "Day" or "Business day" or "Period starting" or "Opened" &&
            value is string text && DateOnly.TryParseExact(text, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
            return date.ToString("dd-MM-yyyy", CultureInfo.InvariantCulture);
        return value;
    }

    private static void WriteRow(XmlWriter writer, int rowNumber, IEnumerable<object?> row)
    {
        writer.WriteStartElement("row", SheetNamespace);
        var rowReference = rowNumber.ToString(CultureInfo.InvariantCulture);
        writer.WriteAttributeString("r", rowReference);
        var column = 0;
        foreach (var value in row)
        {
            writer.WriteStartElement("c", SheetNamespace);
            writer.WriteAttributeString("r", ColumnReference(++column) + rowReference);
            if (value is int or long or decimal)
                writer.WriteElementString("v", SheetNamespace, Convert.ToString(value, CultureInfo.InvariantCulture));
            else if (value is not null)
            {
                writer.WriteAttributeString("t", "inlineStr");
                writer.WriteStartElement("is", SheetNamespace);
                writer.WriteStartElement("t", SheetNamespace);
                writer.WriteAttributeString("xml", "space", "http://www.w3.org/XML/1998/namespace", "preserve");
                writer.WriteString(InvalidXmlText().Replace(value.ToString()!, ""));
                writer.WriteEndElement();
                writer.WriteEndElement();
            }
            writer.WriteEndElement();
        }
        writer.WriteEndElement();
    }

    private static string ColumnReference(int column)
    {
        var letters = "";
        while (column > 0)
        {
            column--;
            letters = (char)('A' + column % 26) + letters;
            column /= 26;
        }
        return letters;
    }

    private static void Write(ZipArchive archive, string path, string data)
    {
        using var writer = new StreamWriter(archive.CreateEntry(path).Open(), new UTF8Encoding(false));
        writer.Write(data);
    }

    [GeneratedRegex(@"[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]")]
    private static partial Regex InvalidXmlText();
}

