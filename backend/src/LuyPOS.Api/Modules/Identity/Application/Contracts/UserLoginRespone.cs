namespace LuyPOS.Api.Modules.Identity.Application.Contracts;

public sealed record UserLoginRespone(string Message, bool Success, string Username)
{
    public string Token { get; init; } = string.Empty;
    public int ExpiresIn { get; init; } = 7200;
    public string RefreshToken => string.Empty;
    public IReadOnlyCollection<string> Roles { get; init; } = [];
    public string TokenType => "Bearer";
    public int Status => Success ? 200 : 400;
}
