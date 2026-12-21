using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using LuyPOS.Api.Modules.Dining.Application;
using Microsoft.AspNetCore.WebUtilities;

namespace LuyPOS.Api.Modules.Dining.Infrastructure;

public sealed class DiningCredentials(IConfiguration configuration) : IDiningCredentials
{
    private readonly byte[] pinKey = HMACSHA256.HashData(
        Encoding.UTF8.GetBytes(configuration["AppSettings:JwtSecretKey"]!), "LuyPOS/Dining/JoinPin/v1"u8);

    public string CreateQrToken() => WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(24));

    public string CreatePin() => RandomNumberGenerator.GetInt32(1_000_000).ToString("D6", CultureInfo.InvariantCulture);

    public byte[] HashPin(Guid salt, string pin) => HMACSHA256.HashData(pinKey, Encoding.ASCII.GetBytes($"{salt:N}:{pin}"));

    public bool VerifyPin(Guid salt, string pin, byte[] hash) =>
        CryptographicOperations.FixedTimeEquals(HashPin(salt, pin), hash);

    public string CreateGuestCredential() => Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
    public string HashGuestCredential(string credential) => Convert.ToHexString(SHA256.HashData(Encoding.ASCII.GetBytes(credential)));
}
