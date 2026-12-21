using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Infrastructure.Http;

public sealed class ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (RequestValidationException exception)
        {
            await WriteProblemDetailsAsync(
                context,
                StatusCodes.Status400BadRequest,
                "Validation failed.",
                exception.Errors);
        }
        catch (NotFoundException exception)
        {
            await WriteProblemDetailsAsync(
                context,
                StatusCodes.Status404NotFound,
                exception.Message);
        }
        catch (UnauthorizedAccessException)
        {
            await WriteProblemDetailsAsync(context, StatusCodes.Status401Unauthorized, "Invalid credentials or employee session.");
        }
        catch (ForbiddenException)
        {
            await WriteProblemDetailsAsync(context, StatusCodes.Status403Forbidden, "You do not have access to this operation.");
        }
        catch (ConflictException exception)
        {
            await WriteProblemDetailsAsync(context, StatusCodes.Status409Conflict, exception.Message);
        }
        catch (DbUpdateConcurrencyException)
        {
            await WriteProblemDetailsAsync(context, StatusCodes.Status409Conflict, "The record changed. Reload and try again.");
        }
        catch (Exception exception) when (!context.Response.HasStarted && !context.RequestAborted.IsCancellationRequested)
        {
            logger.LogError("Request {TraceId} failed with {ExceptionType}.", context.TraceIdentifier, exception.GetType().Name);
            await WriteProblemDetailsAsync(context, StatusCodes.Status500InternalServerError, "An unexpected error occurred.");
        }
    }

    private static async Task WriteProblemDetailsAsync(
        HttpContext context,
        int statusCode,
        string title,
        object? errors = null)
    {
        context.Response.StatusCode = statusCode;

        var problemDetails = new ProblemDetails
        {
            Status = statusCode,
            Title = title,
            Instance = context.Request.Path
        };

        if (errors is not null)
        {
            problemDetails.Extensions["errors"] = errors;
        }

        await context.Response.WriteAsJsonAsync(problemDetails);
    }
}
