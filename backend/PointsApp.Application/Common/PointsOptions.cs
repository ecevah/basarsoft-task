namespace PointsApp.Application.Common;

public sealed class PointsOptions
{
    public const string SectionName = "Points";

    /// <summary>A new/moved point closer than this (geodesic metres) to an existing one triggers a near-duplicate warning.</summary>
    public double DuplicateThresholdMeters { get; set; } = 10;

    /// <summary>Upper bound on polygon vertices accepted by the within query.</summary>
    public int MaxPolygonVertices { get; set; } = 1000;

    /// <summary>Insert the 30 demo points at startup when the table is empty (Development and docker compose).</summary>
    public bool SeedDemoData { get; set; }
}
