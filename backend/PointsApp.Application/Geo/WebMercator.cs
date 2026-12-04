namespace PointsApp.Application.Geo;

/// <summary>
/// Spherical Web Mercator (EPSG:3857) &lt;-&gt; WGS84 (EPSG:4326) conversion.
/// x = R·λ, y = R·ln(tan(π/4 + φ/2)); inverse λ = x/R, φ = 2·atan(e^(y/R)) − π/2.
/// </summary>
public static class WebMercator
{
    /// <summary>Semi-major axis of WGS84, used as the sphere radius by EPSG:3857.</summary>
    public const double EarthRadius = 6378137d;

    /// <summary>Latitude at which the projection becomes a square world: atan(sinh(π)).</summary>
    public const double MaxLatitude = 85.0511287798066;

    /// <summary>Half the world width in metres (R·π); the x/y range is [-MaxExtent, MaxExtent].</summary>
    public const double MaxExtent = EarthRadius * Math.PI;

    public static (double X, double Y) FromWgs84(double lon, double lat)
    {
        if (double.IsNaN(lon) || lon < -180 || lon > 180)
            throw new ArgumentOutOfRangeException(nameof(lon), lon, "Longitude must be within [-180, 180].");
        if (double.IsNaN(lat) || lat < -MaxLatitude || lat > MaxLatitude)
            throw new ArgumentOutOfRangeException(nameof(lat), lat, $"Latitude must be within [-{MaxLatitude}, {MaxLatitude}].");

        var x = EarthRadius * DegToRad(lon);
        var y = EarthRadius * Math.Log(Math.Tan(Math.PI / 4 + DegToRad(lat) / 2));
        return (x, y);
    }

    public static (double Lon, double Lat) ToWgs84(double x, double y)
    {
        if (double.IsNaN(x) || Math.Abs(x) > MaxExtent + 1e-6)
            throw new ArgumentOutOfRangeException(nameof(x), x, "X is outside the EPSG:3857 extent.");
        if (double.IsNaN(y) || Math.Abs(y) > MaxExtent + 1e-6)
            throw new ArgumentOutOfRangeException(nameof(y), y, "Y is outside the EPSG:3857 extent.");

        var lon = RadToDeg(x / EarthRadius);
        var lat = RadToDeg(2 * Math.Atan(Math.Exp(y / EarthRadius)) - Math.PI / 2);
        return (lon, lat);
    }

    private static double DegToRad(double deg) => deg * Math.PI / 180d;
    private static double RadToDeg(double rad) => rad * 180d / Math.PI;
}
