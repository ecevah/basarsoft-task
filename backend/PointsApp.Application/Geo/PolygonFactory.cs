using NetTopologySuite.Geometries;
using PointsApp.Application.Points;

namespace PointsApp.Application.Geo;

/// <summary>Builds an SRID 4326 NTS polygon from a GeoJSON Polygon. Structural checks live in the validator.</summary>
public static class PolygonFactory
{
    public static Polygon Create(GeoJsonPolygon geometry)
    {
        var rings = geometry.Coordinates!
            .Select(ring => Wgs84.Factory.CreateLinearRing(ring.Select(p => new Coordinate(p[0], p[1])).ToArray()))
            .ToArray();
        return Wgs84.Factory.CreatePolygon(rings[0], rings[1..]);
    }
}
