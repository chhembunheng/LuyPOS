using System.ComponentModel.DataAnnotations;

namespace LuyPOS.Api.Modules.Dining.Application.Contracts;

public class DiningListQuery
{
    [StringLength(100)] public string? Search { get; set; }
    [Range(1, 1000000)] public int Page { get; set; } = 1;
    [Range(1, 100)] public int PageSize { get; set; } = 24;
    public bool? Active { get; set; }
}

public sealed class TableListQuery : DiningListQuery
{
    [Range(1, long.MaxValue)] public long? AreaId { get; set; }
}

public sealed record DiningPage<T>(T[] Items, int Page, int PageSize, int Total);
public sealed record AreaRequest([Required, StringLength(120)] string Name, [StringLength(120)] string? NameKh,
    [Range(0, 1000000)] int DisplayOrder, bool IsActive = true);
public sealed record AreaResponse(long Id, string Name, string? NameKh, int DisplayOrder, bool IsActive);
public sealed record AreaOption(long Id, string Name, string? NameKh);
public sealed record TableRequest([Required, RegularExpression("^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$")] string Number,
    [Required, StringLength(120)] string DisplayName, [Range(1, long.MaxValue)] long DiningAreaId,
    [Range(1, 50)] int SeatCapacity, bool IsActive = true);
public sealed record TableResponse(long Id, string Number, string DisplayName, long DiningAreaId, string AreaName,
    int SeatCapacity, bool IsActive, string State, DateTime? CreatedAt, DateTime? UpdatedAt, SessionResponse? Session);
public sealed record TablePage(TableResponse[] Items, int Page, int PageSize, int Total, DateTime ServerTime);
public sealed record TableStateRequest([Required, StringLength(16)] string State);
public sealed record SessionResponse(long Id, long TableId, string Status, DateTime OpenedAt, DateTime ExpiresAt,
    DateTime PinExpiresAt, int GuestCount);
public sealed record IssuedPin(SessionResponse Session, string Pin);
public sealed record CloseSessionRequest(bool Cancelled = false);
public sealed record TransferRequest([Range(1, long.MaxValue)] long TableId);
public sealed record MergeRequest([Range(1, long.MaxValue)] long TargetSessionId);
public sealed record QrResponse(string Url, string TableNumber, string DisplayName);
public sealed record SessionTarget(long TableId, string Number, string DisplayName, string AreaName, long? SessionId);

public sealed record GuestRestaurant(string NameEn, string NameKh, string? LogoUrl, string DefaultLanguage, string[] EnabledLanguages, int SessionTimeoutMinutes);
public sealed record GuestLanding(string RestaurantNameEn, string RestaurantNameKh, string? LogoUrl, string DefaultLanguage,
    string TableNumber, string DisplayName, string AreaName, string? AreaNameKh, bool CanJoin, string[] EnabledLanguages);
public sealed record GuestSessionResponse(string TableNumber, string DisplayName, string AreaName, string Status, DateTime ExpiresAt);
public sealed record GuestJoinRequest([Required, RegularExpression("^[0-9]{6}$")] string Pin);
public sealed record GuestJoinResponse(string Credential, GuestSessionResponse Session);
public sealed record AuthenticatedGuest(long GuestId, long SessionId, GuestSessionResponse View);
