import { useEffect, useLayoutEffect, useRef } from 'react';
import type Polygon from 'ol/geom/Polygon';
import Draw, { createBox } from 'ol/interaction/Draw';
import { unByKey } from 'ol/Observable';
import type { Coordinate } from 'ol/coordinate';
import { toLonLat } from 'ol/proj';
import { useMap } from '../map/useMap';
import { sketchStyle } from '../map/styles';
import { isEditable } from './isEditable';
import type { GeoJsonPolygon } from '../types';

export type DrawKind = 'rectangle' | 'polygon';

/**
 * Rectangle (two clicks, createBox) or free polygon (click per vertex, double-click to finish). Backspace removes
 * the last polygon vertex (no redo). Leaving the tool (Esc, another tool) removes the interaction, which also
 * aborts an unfinished sketch. The finished shape is handed over in EPSG:3857, as drawn.
 */
export function useDrawSelectTool(kind: DrawKind | null, onDrawn: (polygon3857: Polygon) => void) {
  const map = useMap()?.map;
  const onDrawnRef = useRef(onDrawn);
  useLayoutEffect(() => {
    onDrawnRef.current = onDrawn;
  });

  useEffect(() => {
    if (!map || !kind) return;
    const draw =
      kind === 'rectangle'
        ? new Draw({ type: 'Circle', geometryFunction: createBox(), style: sketchStyle })
        : new Draw({ type: 'Polygon', style: sketchStyle });
    map.addInteraction(draw);
    const key = draw.on('drawend', (event) => onDrawnRef.current(event.feature.getGeometry() as Polygon));

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Backspace' || kind !== 'polygon' || isEditable(event.target)) return;
      event.preventDefault(); // Backspace must not navigate or edit anything else
      draw.removeLastPoint();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      unByKey(key);
      map.removeInteraction(draw); // also aborts a sketch in progress
    };
  }, [map, kind]);
}

/**
 * The drawn EPSG:3857 polygon as RFC 7946 GeoJSON in EPSG:4326 (what the API expects).
 *
 * PostGIS tests EPSG:4326 geometry on a lon/lat plane, so it treats each edge as a straight line in degrees. The user
 * drew straight lines in Web Mercator, and latitude is not linear in Mercator y: reprojecting only the vertices would
 * bend every slanted edge (≈ 7 km off at the middle of an edge from 26°E 36°N to 45°E 42°N). Edges are therefore split in
 * EPSG:3857 before reprojecting, so the shape the server tests is the shape the user sees.
 */
export function toGeoJsonPolygon(polygon3857: Polygon): GeoJsonPolygon {
  const rings = polygon3857.getCoordinates();
  const slantedLatSpan = rings.flatMap((ring) => ring.slice(1).map((p, i) => slantedEdgeLatSpan(ring[i], p)));
  const totalSpan = slantedLatSpan.reduce((sum, span) => sum + span, 0);
  const drawnVertices = rings.reduce((sum, ring) => sum + ring.length, 0);
  // Inserted vertices are fewer than totalSpan / step, so the request stays under the API's vertex limit. The step
  // only grows past DENSIFY_STEP_DEG for very large polygons; with no room left, the edges are sent as drawn.
  const budget = MAX_API_VERTICES - VERTEX_MARGIN - drawnVertices;
  const step = budget > 0 ? Math.max(DENSIFY_STEP_DEG, totalSpan / budget) : Infinity;

  const densified = rings.map((ring) => {
    const out: Coordinate[] = [ring[0]];
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = [ring[i - 1], ring[i]];
      const parts = Math.ceil(slantedEdgeLatSpan(a, b) / step);
      for (let k = 1; k < parts; k++) {
        const t = k / parts;
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      out.push(b);
    }
    return out.map((c) => toLonLat(c));
  });
  return { type: 'Polygon', coordinates: densified };
}

/** Latitude step between inserted vertices. The residual bend is ≈ 0.07° · (step / 6°)², i.e. about 2 m at 0.1°. */
const DENSIFY_STEP_DEG = 0.1;
/** The API's Points:MaxPolygonVertices; a margin keeps the request safely below it. */
const MAX_API_VERTICES = 1000;
const VERTEX_MARGIN = 100;

/**
 * Latitude span (degrees) of an edge that is bent by reprojection. Horizontal edges (constant latitude) and vertical
 * edges (constant longitude) are straight in both systems, so they need no extra vertices; rectangles stay 5 points.
 */
function slantedEdgeLatSpan(a: Coordinate, b: Coordinate): number {
  if (a[0] === b[0] || a[1] === b[1]) return 0;
  return Math.abs(toLonLat(b)[1] - toLonLat(a)[1]);
}
