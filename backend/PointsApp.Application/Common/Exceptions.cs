namespace PointsApp.Application.Common;

public sealed class NotFoundException(string resource, object key)
    : Exception($"{resource} '{key}' bulunamadı.");

/// <summary>
/// A business-rule conflict, mapped to HTTP 409 ProblemDetails. <see cref="Type"/> is the problem type URI;
/// <see cref="Extensions"/> are copied verbatim into the ProblemDetails body (e.g. the nearest point).
/// </summary>
public sealed class ConflictException(string type, string title, string detail, IReadOnlyDictionary<string, object?>? extensions = null)
    : Exception(detail)
{
    public string Type { get; } = type;
    public string Title { get; } = title;
    public IReadOnlyDictionary<string, object?> Extensions { get; } = extensions ?? new Dictionary<string, object?>();
}

public static class ProblemTypes
{
    private const string Base = "https://points.local/problems/";
    public const string DuplicateCode = Base + "duplicate-code";
    public const string NearDuplicate = Base + "near-duplicate";
}
