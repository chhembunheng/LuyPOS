namespace LuyPOS.Api.Modules.Identity.Application.Contracts;

public sealed record EmployeeSession(long Id, string Username, string Role, IReadOnlyCollection<string> Permissions);
