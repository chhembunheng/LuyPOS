namespace LuyPOS.Api.Shared.Domain;

public sealed class ConflictException(string message) : Exception(message);
