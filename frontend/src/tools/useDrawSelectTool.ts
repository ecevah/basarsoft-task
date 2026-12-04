import { useEffect, useLayoutEffect, useRef } from 'react';
import type Polygon from 'ol/geom/Polygon';
import Draw, { createBox } from 'ol/interaction/Draw';
import { unByKey } from 'ol/Observable';
import { useMap } from '../map/useMap';
import { sketchStyle } from '../map/styles';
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

function isEditable(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
}

/** The drawn EPSG:3857 polygon as RFC 7946 GeoJSON in EPSG:4326 (what the API expects). */
export function toGeoJsonPolygon(polygon3857: Polygon): GeoJsonPolygon {
  const polygon4326 = polygon3857.clone().transform('EPSG:3857', 'EPSG:4326') as Polygon;
  return { type: 'Polygon', coordinates: polygon4326.getCoordinates() };
}
