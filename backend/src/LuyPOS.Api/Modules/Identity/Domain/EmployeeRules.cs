using LuyPOS.Api.Shared.Domain;
using System.ComponentModel.DataAnnotations;

namespace LuyPOS.Api.Modules.Identity.Domain;

public static class EmployeeRules
{
    public const int MinimumPasswordLength = 8;
    public const int MaximumPasswordLength = 128;
    public const string PasswordLengthMessage = "Use a password of 8 to 128 characters.";

    public static bool ValidPassword(string? password) =>
        password is { Length: >= MinimumPasswordLength and <= MaximumPasswordLength } && !string.IsNullOrWhiteSpace(password);

    public static void ValidateIdentity(string name, string email)
    {
        if (name.Length is < 2 or > 100 || name.Contains('@') ||
            email.Length > 100 || !new EmailAddressAttribute().IsValid(email))
            throw new RequestValidationException(["Use a username of 2 to 100 characters without @ and a valid email."]);
    }

    public static void EnsureOwnerRemains(bool removesActiveOwner, int activeOwners)
    {
        if (removesActiveOwner && activeOwners <= 1)
            throw new ConflictException("At least one active owner is required.");
    }
}
