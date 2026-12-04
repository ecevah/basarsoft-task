namespace PointsApp.Application.Domain;

public static class Categories
{
    public static IReadOnlyList<string> All { get; } = Enum.GetNames<PointCategory>();

    /// <summary>Exact, case-sensitive match on the enum name; numeric strings like "1" are rejected.</summary>
    public static bool TryParse(string? value, out PointCategory category)
    {
        category = default;
        return value is not null && All.Contains(value) && Enum.TryParse(value, out category);
    }
}
