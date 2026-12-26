using System.Security.Cryptography;
using System.Text;
using LuyPOS.Api.Modules.Dining.Application;
using Microsoft.AspNetCore.WebUtilities;

namespace LuyPOS.Api.Modules.Dining.Infrastructure;

public sealed class DiningCredentials : IDiningCredentials
{
    public string CreateQrToken() => WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(24));

    public string CreateGuestCredential() => Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
    public string HashGuestCredential(string credential) => Convert.ToHexString(SHA256.HashData(Encoding.ASCII.GetBytes(credential)));
}
