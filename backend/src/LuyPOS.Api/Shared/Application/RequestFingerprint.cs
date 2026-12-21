using System.Security.Cryptography;
using System.Text.Json;

namespace LuyPOS.Api.Shared.Application;

internal static class RequestFingerprint
{
    public static string Create<T>(T data) => Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(data)));
}

