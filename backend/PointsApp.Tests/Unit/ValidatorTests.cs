using FluentValidation.TestHelper;
using Microsoft.Extensions.Options;
using PointsApp.Application.Common;
using PointsApp.Application.Points;

namespace PointsApp.Tests.Unit;

public class PointRequestValidatorTests
{
    private readonly PointRequestValidator _validator = new();

    private static PointRequest Valid() => new("Ankara Depo", "D-001", "Açıklama", "Depo", 32.85, 39.93);

    [Fact]
    public void Valid_request_passes() => _validator.TestValidate(Valid()).ShouldNotHaveAnyValidationErrors();

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" A ")]            // trimmed to 1 char
    public void Name_too_short_fails(string? name) =>
        _validator.TestValidate(Valid() with { Name = name })
            .ShouldHaveValidationErrorFor(x => x.Name).WithErrorMessage(ValidationMessages.Name);

    [Fact]
    public void Name_of_100_chars_passes_and_101_fails()
    {
        _validator.TestValidate(Valid() with { Name = new string('a', 100) }).ShouldNotHaveValidationErrorFor(x => x.Name);
        _validator.TestValidate(Valid() with { Name = new string('a', 101) }).ShouldHaveValidationErrorFor(x => x.Name);
    }

    [Theory]
    [InlineData("D-001")]
    [InlineData("a_b-9")]
    [InlineData("X")]
    public void Valid_codes_pass(string code) =>
        _validator.TestValidate(Valid() with { Code = code }).ShouldNotHaveValidationErrorFor(x => x.Code);

    [Theory]
    [InlineData("D 001")]
    [InlineData("Ş-001")]
    [InlineData("D/001")]
    public void Codes_with_other_characters_fail(string code) =>
        _validator.TestValidate(Valid() with { Code = code })
            .ShouldHaveValidationErrorFor(x => x.Code).WithErrorMessage(ValidationMessages.CodeFormat);

    [Fact]
    public void Missing_or_long_code_fails_with_length_message()
    {
        _validator.TestValidate(Valid() with { Code = null })
            .ShouldHaveValidationErrorFor(x => x.Code).WithErrorMessage(ValidationMessages.CodeLength);
        _validator.TestValidate(Valid() with { Code = new string('a', 51) })
            .ShouldHaveValidationErrorFor(x => x.Code).WithErrorMessage(ValidationMessages.CodeLength);
    }

    [Fact]
    public void Description_over_500_fails()
    {
        _validator.TestValidate(Valid() with { Description = new string('a', 500) }).ShouldNotHaveValidationErrorFor(x => x.Description);
        _validator.TestValidate(Valid() with { Description = new string('a', 501) })
            .ShouldHaveValidationErrorFor(x => x.Description).WithErrorMessage(ValidationMessages.Description);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("depo")]           // case-sensitive
    [InlineData("Müşteri")]        // display name, not the stored value
    [InlineData("1")]              // numeric enum values are not accepted
    public void Unknown_category_fails(string? category) =>
        _validator.TestValidate(Valid() with { Category = category })
            .ShouldHaveValidationErrorFor(x => x.Category).WithErrorMessage(ValidationMessages.Category);

    [Theory]
    [InlineData(null, 39.0)]
    [InlineData(180.01, 39.0)]
    [InlineData(-180.01, 39.0)]
    public void Invalid_lon_fails(double? lon, double lat) =>
        _validator.TestValidate(Valid() with { Lon = lon, Lat = lat }).ShouldHaveValidationErrorFor(x => x.Lon);

    [Theory]
    [InlineData(null)]
    [InlineData(85.06)]
    [InlineData(-90.0)]
    public void Invalid_lat_fails(double? lat) =>
        _validator.TestValidate(Valid() with { Lat = lat }).ShouldHaveValidationErrorFor(x => x.Lat);

    [Fact]
    public void Coordinate_bounds_are_inclusive() =>
        _validator.TestValidate(Valid() with { Lon = 180, Lat = 85.05 }).ShouldNotHaveAnyValidationErrors();
}

public class PointQueryValidatorTests
{
    private readonly PointQueryValidator _validator = new();

    [Fact]
    public void Defaults_pass() => _validator.TestValidate(new PointQuery()).ShouldNotHaveAnyValidationErrors();

    [Theory]
    [InlineData("name")]
    [InlineData("createdAt")]
    [InlineData("CODE")]
    [InlineData("lat")]
    [InlineData("lon")]
    public void Whitelisted_sort_passes(string sort) =>
        _validator.TestValidate(new PointQuery { Sort = sort }).ShouldNotHaveAnyValidationErrors();

    [Theory]
    [InlineData("id; DROP TABLE points")]
    [InlineData("location")]
    public void Unknown_sort_fails(string sort) =>
        _validator.TestValidate(new PointQuery { Sort = sort }).ShouldHaveValidationErrorFor(x => x.Sort);

    [Fact]
    public void Paging_bounds_are_enforced()
    {
        _validator.TestValidate(new PointQuery { Page = 0 }).ShouldHaveValidationErrorFor(x => x.Page);
        _validator.TestValidate(new PointQuery { PageSize = 201 }).ShouldHaveValidationErrorFor(x => x.PageSize);
        _validator.TestValidate(new PointQuery { Dir = "up" }).ShouldHaveValidationErrorFor(x => x.Dir);
    }
}

public class BufferRequestValidatorTests
{
    private readonly BufferRequestValidator _validator = new();

    [Theory]
    [InlineData(500)]
    [InlineData(1000)]
    [InlineData(5000)]
    public void Allowed_radii_pass(int r) =>
        _validator.TestValidate(new BufferRequest(27.14, 38.42, r)).ShouldNotHaveAnyValidationErrors();

    [Theory]
    [InlineData(null)]
    [InlineData(750)]
    [InlineData(0)]
    public void Other_radii_fail(int? r) =>
        _validator.TestValidate(new BufferRequest(27.14, 38.42, r))
            .ShouldHaveValidationErrorFor(x => x.RadiusMeters).WithErrorMessage(ValidationMessages.Radius);
}

public class WithinRequestValidatorTests
{
    private readonly WithinRequestValidator _validator = new(Options.Create(new PointsOptions { MaxPolygonVertices = 10 }));

    private static WithinRequest Polygon(params double[][] ring) => new(new GeoJsonPolygon("Polygon", [ring]));

    private static readonly double[][] Square =
        [[27.0, 38.4], [27.1, 38.4], [27.1, 38.5], [27.0, 38.5], [27.0, 38.4]];

    [Fact]
    public void Closed_simple_polygon_passes() =>
        _validator.TestValidate(Polygon(Square)).ShouldNotHaveAnyValidationErrors();

    [Fact]
    public void Self_intersecting_polygon_fails()
    {
        double[][] bowTie = [[27.0, 38.4], [27.1, 38.5], [27.1, 38.4], [27.0, 38.5], [27.0, 38.4]];
        _validator.TestValidate(Polygon(bowTie))
            .ShouldHaveValidationErrorFor("geometry.coordinates").WithErrorMessage(ValidationMessages.PolygonInvalid);
    }

    [Fact]
    public void Open_ring_fails()
    {
        double[][] open = [[27.0, 38.4], [27.1, 38.4], [27.1, 38.5], [27.0, 38.5]];
        _validator.TestValidate(Polygon(open))
            .ShouldHaveValidationErrorFor("geometry.coordinates").WithErrorMessage(ValidationMessages.PolygonRing);
    }

    [Fact]
    public void Too_many_vertices_fails()
    {
        var ring = Enumerable.Range(0, 11).Select(i => new[] { 27.0 + Math.Cos(i * 0.5) * 0.01, 38.4 + Math.Sin(i * 0.5) * 0.01 }).ToList();
        ring.Add(ring[0]);
        _validator.TestValidate(Polygon([.. ring])).ShouldHaveValidationErrorFor("geometry.coordinates");
    }

    [Fact]
    public void Non_polygon_type_fails() =>
        _validator.TestValidate(new WithinRequest(new GeoJsonPolygon("Point", [Square])))
            .ShouldHaveValidationErrorFor("geometry.type");

    [Fact]
    public void Missing_geometry_fails() =>
        _validator.TestValidate(new WithinRequest(null)).ShouldHaveValidationErrorFor(x => x.Geometry);
}
