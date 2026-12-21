namespace LuyPOS.Api.Shared.Domain;

public sealed class RequestValidationException(IReadOnlyCollection<string> errors)
    : Exception(string.Join(Environment.NewLine, errors))
{
    public IReadOnlyCollection<string> Errors { get; } = errors;
}
