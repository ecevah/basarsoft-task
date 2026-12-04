using System.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace PointsApp.Api.ErrorHandling;

/// <summary>
/// Model binding failures (malformed JSON, wrong value types) never reach FluentValidation. They get the same
/// ValidationProblemDetails shape and language as business validation errors, without System.Text.Json internals.
/// </summary>
public static class InvalidRequestBody
{
    public static IActionResult Create(ActionContext context)
    {
        var failed = context.ModelState.Where(e => e.Value is { Errors.Count: > 0 }).ToList();
        // "request is required" is only a consequence of the body failing to parse; keep it only if it is the sole error.
        if (failed.Count > 1)
            failed.RemoveAll(e => !e.Key.StartsWith('$'));

        var errors = failed
            .ToDictionary(
                e => e.Key.TrimStart('$', '.') is { Length: > 0 } key ? char.ToLowerInvariant(key[0]) + key[1..] : "body",
                _ => new[] { "Değer okunamadı: geçerli bir JSON ve doğru veri tipi gönderiniz." });

        var problem = new ValidationProblemDetails(errors)
        {
            Type = "https://tools.ietf.org/html/rfc9110#section-15.5.1",
            Status = StatusCodes.Status400BadRequest,
            Title = "Geçersiz istek",
            Detail = "İstek gövdesi okunamadı.",
            Extensions = { ["traceId"] = Activity.Current?.Id ?? context.HttpContext.TraceIdentifier },
        };
        return new BadRequestObjectResult(problem) { ContentTypes = { "application/problem+json" } };
    }
}
