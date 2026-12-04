using PointsApp.Application.Geo;

namespace PointsApp.Tests.Unit;

public class WebMercatorTests
{
    // EPSG:3857 values are in metres; 1e-6 m is far below anything that matters on a map.
    private const double Tolerance = 1e-6;

    [Fact]
    public void Origin_maps_to_origin()
    {
        var (x, y) = WebMercator.FromWgs84(0, 0);
        Assert.Equal(0, x, Tolerance);
        Assert.Equal(0, y, Tolerance);
    }

    [Fact]
    public void Antimeridian_maps_to_half_world_width()
    {
        var (x, _) = WebMercator.FromWgs84(180, 0);
        Assert.Equal(20037508.342789244, x, Tolerance);
    }

    [Fact]
    public void Max_latitude_gives_a_square_world()
    {
        var (_, y) = WebMercator.FromWgs84(0, WebMercator.MaxLatitude);
        Assert.Equal(WebMercator.MaxExtent, y, 1e-3);
    }

    [Fact]
    public void Ankara_matches_known_projection()
    {
        // Reference values from PostGIS: ST_Transform(ST_SetSRID(ST_MakePoint(32.8597, 39.9334), 4326), 3857)
        var (x, y) = WebMercator.FromWgs84(32.8597, 39.9334);
        Assert.Equal(3657925.071619731, x, 1e-3);
        Assert.Equal(4856268.863595544, y, 1e-3);
    }

    [Theory]
    [InlineData(32.8597, 39.9334)]
    [InlineData(27.1428, 38.4237)]
    [InlineData(-73.9857, 40.7484)]
    [InlineData(151.2093, -33.8688)]
    [InlineData(0, 85)]
    public void Roundtrip_returns_original_coordinates(double lon, double lat)
    {
        var (x, y) = WebMercator.FromWgs84(lon, lat);
        var (lon2, lat2) = WebMercator.ToWgs84(x, y);
        Assert.Equal(lon, lon2, 1e-9);
        Assert.Equal(lat, lat2, 1e-9);
    }

    [Theory]
    [InlineData(180.0001, 0)]
    [InlineData(-180.0001, 0)]
    [InlineData(0, 85.06)]
    [InlineData(0, -90)]
    [InlineData(double.NaN, 0)]
    public void Out_of_range_input_throws(double lon, double lat)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => WebMercator.FromWgs84(lon, lat));
    }
}
