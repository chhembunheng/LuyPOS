using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Finance.Domain;

public sealed record BusinessPeriod(DateOnly From, DateOnly To, TimeZoneInfo TimeZone)
{
    public DateTime Start => AtMidnight(From);
    public DateTime End => AtMidnight(To.AddDays(1));
    public DateOnly Day(DateTime utc) => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(utc, TimeZone));

    public static BusinessPeriod Select(DateOnly? from, DateOnly? to, DateOnly today, TimeZoneInfo timeZone)
    {
        var start = from ?? today;
        var end = to ?? start;
        if (start.Year < 2000 || end.Year > 9998 || start > end || end.DayNumber - start.DayNumber > 365)
            throw new RequestValidationException(["Choose a valid date range of up to 366 days."]);
        return new BusinessPeriod(start, end, timeZone);
    }

    private DateTime AtMidnight(DateOnly day)
    {
        var local = day.ToDateTime(TimeOnly.MinValue);
        while (TimeZone.IsInvalidTime(local)) local = local.AddMinutes(1);
        return TimeZone.IsAmbiguousTime(local)
            ? new DateTimeOffset(local, TimeZone.GetAmbiguousTimeOffsets(local).Max()).UtcDateTime
            : TimeZoneInfo.ConvertTimeToUtc(local, TimeZone);
    }
}

