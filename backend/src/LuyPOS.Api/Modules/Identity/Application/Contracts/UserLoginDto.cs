using System.ComponentModel.DataAnnotations;

namespace LuyPOS.Api.Modules.Identity.Application.Contracts;

public sealed class UserLoginDto
{
    [Required, StringLength(100)]
    public string Username { get; set; } = string.Empty;

    [Required, StringLength(255)]
    public string Password { get; set; } = string.Empty;
}
