using System.Text.Json;
using FluentValidation;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using PointsApp.Application.Common;

namespace PointsApp.Api.ErrorHandling;

/// <summary>
/// Maps exceptions to RFC 7807 ProblemDetails. Only 500s are logged here (with the stack trace);
/// 4xx outcomes are logged as warnings by the Serilog request logger.
/// </summary>
public sealed class GlobalExceptionHandler(IProblemDetailsService problemDetails, ILogger<GlobalExceptionHandler> logger)
    : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken ct)
    {
        ProblemDetails problem = exception switch
        {
            ValidationException ve => new ValidationProblemDetails(ToErrors(ve))
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Doğrulama hatası",
                Detail = "Bir veya daha fazla alan geçersiz.",
            },
            NotFoundException nf => new ProblemDetails
            {
                Status = StatusCodes.Status404NotFound,
                Title = "Kayıt bulunamadı",
                Detail = nf.Message,
            },
            ConflictException ce => WithExtensions(new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Type = ce.Type,
                Title = ce.Title,
                Detail = ce.Message,
            }, ce.Extensions),
            BadHttpRequestException or JsonException => new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Geçersiz istek",
                Detail = "İstek gövdesi okunamadı.",
            },
            _ => new ProblemDetails
            {
                Status = StatusCodes.Status500InternalServerError,
                Title = "Beklenmeyen bir hata oluştu",
                Detail = "İşlem tamamlanamadı. Sorun devam ederse traceId ile bildiriniz.",
            },
        };

        if (problem.Status == StatusCodes.Status500InternalServerError)
            logger.LogError(exception, "Unhandled exception for {Method} {Path}", context.Request.Method, context.Request.Path);

        context.Response.StatusCode = problem.Status!.Value;
        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context,
            ProblemDetails = problem,
            Exception = exception,
        });
    }

    /// <summary>Groups failures by field, with camelCase keys matching the JSON property names the client sends.</summary>
    private static Dictionary<string, string[]> ToErrors(ValidationException ve) =>
        ve.Errors
            .GroupBy(e => CamelCase(e.PropertyName))
            .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage).Distinct().ToArray());

    private static string CamelCase(string path) =>
        string.Join('.', path.Split('.').Select(JsonNamingPolicy.CamelCase.ConvertName));

    private static ProblemDetails WithExtensions(ProblemDetails problem, IReadOnlyDictionary<string, object?> extensions)
    {
        foreach (var (key, value) in extensions)
            problem.Extensions[key] = value;
        return problem;
    }
}
