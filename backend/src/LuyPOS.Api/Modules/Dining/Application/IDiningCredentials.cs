namespace LuyPOS.Api.Modules.Dining.Application;

public interface IDiningCredentials
{
    string CreateQrToken();
    string CreatePin();
    byte[] HashPin(Guid salt, string pin);
    bool VerifyPin(Guid salt, string pin, byte[] hash);
    string CreateGuestCredential();
    string HashGuestCredential(string credential);
}
