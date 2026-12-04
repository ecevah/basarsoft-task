using NetTopologySuite;
using NetTopologySuite.Geometries;

namespace PointsApp.Application.Geo;

/// <summary>
/// The one geometry factory of the app. NTS defaults to SRID 0; mixing SRID 0 with the SRID 4326 column makes PostGIS
/// fail with "Operation on mixed SRID geometries", so every geometry sent to the database is built here.
/// </summary>
public static class Wgs84
{
    public const int Srid = 4326;

    public static GeometryFactory Factory { get; } =
        NtsGeometryServices.Instance.CreateGeometryFactory(new PrecisionModel(), Srid);

    public static Point Point(double lon, double lat) => Factory.CreatePoint(new Coordinate(lon, lat));
}
