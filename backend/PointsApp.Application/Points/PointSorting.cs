namespace PointsApp.Application.Points;

public enum PointSortField { CreatedAt, Name, Code, Category, Lat, Lon }

/// <summary>Whitelist for the user-supplied sort parameters: nothing from the query string ever reaches SQL as text.</summary>
public static class PointSorting
{
    public static readonly IReadOnlyDictionary<string, PointSortField> Fields =
        new Dictionary<string, PointSortField>(StringComparer.OrdinalIgnoreCase)
        {
            ["createdAt"] = PointSortField.CreatedAt,
            ["name"] = PointSortField.Name,
            ["code"] = PointSortField.Code,
            ["category"] = PointSortField.Category,
            ["lat"] = PointSortField.Lat,
            ["lon"] = PointSortField.Lon,
        };

    public static readonly IReadOnlySet<string> Directions =
        new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "asc", "desc" };

    public static PointSortField ParseField(string? sort) =>
        string.IsNullOrWhiteSpace(sort) ? PointSortField.CreatedAt : Fields[sort];

    public static bool IsDescending(string? dir) =>
        string.IsNullOrWhiteSpace(dir) || dir.Equals("desc", StringComparison.OrdinalIgnoreCase);
}
