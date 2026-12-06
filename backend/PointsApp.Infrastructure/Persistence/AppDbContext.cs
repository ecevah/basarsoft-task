using Microsoft.EntityFrameworkCore;
using PointsApp.Application.Domain;

namespace PointsApp.Infrastructure.Persistence;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<MapPoint> Points => Set<MapPoint>();

    /// <summary>PostgreSQL's built-in <c>translate(input, from, to)</c>; usable only inside LINQ queries.</summary>
    public static string Translate(string input, string from, string to) =>
        throw new NotSupportedException("Translated to SQL by EF Core; not callable in .NET code.");

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasPostgresExtension("postgis");
        modelBuilder.HasDbFunction(typeof(AppDbContext).GetMethod(nameof(Translate))!).HasName("translate").IsBuiltIn();

        var point = modelBuilder.Entity<MapPoint>();
        point.ToTable("points");
        point.HasKey(p => p.Id);

        point.Property(p => p.Name).HasMaxLength(100).IsRequired();
        point.Property(p => p.Code).HasMaxLength(50).IsRequired();
        point.Property(p => p.Description).HasMaxLength(500);
        point.Property(p => p.Category).HasConversion<string>().HasMaxLength(20).IsRequired();
        point.Property(p => p.Location).HasColumnType("geometry(Point,4326)").IsRequired();

        // EPSG:3857 is derived data: the database computes it from `location`, so it can never drift.
        point.Property(p => p.X3857).HasComputedColumnSql("ST_X(ST_Transform(location, 3857))", stored: true);
        point.Property(p => p.Y3857).HasComputedColumnSql("ST_Y(ST_Transform(location, 3857))", stored: true);

        point.Property(p => p.CreatedAt).HasDefaultValueSql("now()");

        point.HasIndex(p => p.Location).HasMethod("gist").HasDatabaseName("ix_points_location");
        point.HasIndex(p => p.Category).HasDatabaseName("ix_points_category");
        // Expression indexes EF cannot model, created in migrations:
        // ix_points_location_geog ((location::geography)), see InitialCreate;
        // ix_points_code UNIQUE (lower(code)), so "abc-1" and "ABC-1" cannot both exist, see CaseInsensitiveCodeIndex.
    }
}
