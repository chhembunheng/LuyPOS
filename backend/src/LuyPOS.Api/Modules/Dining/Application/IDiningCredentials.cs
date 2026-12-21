namespace LuyPOS.Api.Modules.Dining.Application;

public interface IDiningCredentials
{
    string CreateQrToken();
    string CreateGuestCredential();
    string HashGuestCredential(string credential);
}
