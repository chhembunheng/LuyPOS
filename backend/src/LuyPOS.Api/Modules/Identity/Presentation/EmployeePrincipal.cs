using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using System.Globalization;
using System.Security.Claims;

namespace LuyPOS.Api.Modules.Identity.Presentation;

public static class EmployeePrincipal
{
    public static long EmployeeId(this ClaimsPrincipal principal) =>
        long.Parse(principal.FindFirstValue("user_id")!, CultureInfo.InvariantCulture);

    public static EmployeeSession ToEmployeeSession(this ClaimsPrincipal principal) => new(
        principal.EmployeeId(), principal.Identity!.Name!, principal.FindFirstValue("role")!,
        principal.FindAll(PermissionCatalog.Claim).Select(x => x.Value).ToArray());

    public static ClaimsPrincipal Create(string sessionId, EmployeeSession employee, DateTime expires)
    {
        var claims = new List<Claim>
        {
            new("user_id", employee.Id.ToString(CultureInfo.InvariantCulture)),
            new("username", employee.Username), new("role", employee.Role), new("sid", sessionId)
        };
        claims.Add(new Claim("exp", new DateTimeOffset(expires).ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture)));
        claims.AddRange(employee.Permissions.Select(permission => new Claim(PermissionCatalog.Claim, permission)));
        return new ClaimsPrincipal(new ClaimsIdentity(claims, "Bearer", "username", "role"));
    }
}
