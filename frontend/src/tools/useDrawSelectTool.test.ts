import { describe, expect, it } from 'vitest';
import Polygon from 'ol/geom/Polygon';
import { fromLonLat, toLonLat } from 'ol/proj';
import { toGeoJsonPolygon } from './useDrawSelectTool';

type Position = number[];

/** Even-odd ray casting on the lon/lat plane: the same planar test PostGIS applies to EPSG:4326 geometry. */
function insideRing(point: Position, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > point[1] !== yj > point[1] && point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** A polygon as the Draw interaction hands it over: vertices given in lon/lat, stored in EPSG:3857. */
function drawn(lonLats: Position[]): Polygon {
  return new Polygon([lonLats.map((c) => fromLonLat(c))]);
}

function ellipse(vertexCount: number, center: Position, radiusLon: number, radiusLat: number): Polygon {
  const ring: Position[] = [];
  for (let i = 0; i < vertexCount; i++) {
    const a = (2 * Math.PI * i) / vertexCount;
    ring.push([center[0] + radiusLon * Math.cos(a), center[1] + radiusLat * Math.sin(a)]);
  }
  return drawn([...ring, ring[0]]);
}

describe('toGeoJsonPolygon', () => {
  it('keeps a point just inside a long slanted edge inside', () => {
    const triangle = drawn([[26, 36], [45, 42], [45, 36], [26, 36]]);
    const [a, b] = triangle.getCoordinates()[0];
    // Middle of the 26E 36N → 45E 42N edge as drawn (straight in EPSG:3857), moved ~50 m towards the inside (south-east).
    const pointLonLat = toLonLat([(a[0] + b[0]) / 2 + 35, (a[1] + b[1]) / 2 - 35]);

    const verticesOnly = (triangle.clone().transform('EPSG:3857', 'EPSG:4326') as Polygon).getCoordinates()[0];
    expect(insideRing(pointLonLat, verticesOnly)).toBe(false); // the bug the densification fixes

    const ring = toGeoJsonPolygon(triangle).coordinates[0];
    expect(insideRing(pointLonLat, ring)).toBe(true);
  });

  it('leaves a rectangle at 5 positions', () => {
    const rectangle = drawn([[26, 36], [45, 36], [45, 42], [26, 42], [26, 36]]);
    expect(toGeoJsonPolygon(rectangle).coordinates[0]).toHaveLength(5);
  });

  it.each([
    ['a triangle', drawn([[26, 36], [45, 42], [45, 36], [26, 36]])],
    ['a 60-vertex continent-size polygon', ellipse(60, [35, 30], 30, 40)],
    ['an 850-vertex polygon', ellipse(850, [35, 39], 15, 10)],
    ['a 950-vertex polygon (no room left to densify)', ellipse(950, [35, 39], 15, 10)],
  ])('stays at most 1000 positions and closed for %s', (_, polygon) => {
    const ring = toGeoJsonPolygon(polygon).coordinates[0];
    expect(ring.length).toBeLessThanOrEqual(1000);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
  });
});
