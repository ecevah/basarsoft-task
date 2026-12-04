import { useCallback, useEffect, useState } from 'react';
import Feature from 'ol/Feature';
import Point from 'ol/geom/Point';
import { useMap } from '../map/useMap';
import type { MapCoordinate } from '../types';

/**
 * "Add Point" tool. While active the map cursor is a crosshair; a click (routed by useMapClick) becomes the
 * draft location, drawn on the sketch layer until the form is saved or cancelled.
 * Every effect undoes exactly what it did, so toggling the tool any number of times leaves no residue.
 */
export function useAddPointTool(active: boolean) {
  const handles = useMap();
  const [draft, setDraft] = useState<MapCoordinate | null>(null);

  // Crosshair cursor only while the tool is active.
  useEffect(() => {
    if (!handles || !active) return;
    const viewport = handles.map.getViewport();
    if (!viewport) return;
    viewport.classList.add('cursor-crosshair');
    return () => viewport.classList.remove('cursor-crosshair');
  }, [handles, active]);

  // Leaving the tool (Esc, another tool) discards an unsaved draft. Adjusted during render, not in an effect,
  // so there is no extra render with a stale marker (https://react.dev/learn/you-might-not-need-an-effect).
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (!active) setDraft(null);
  }

  // Draft marker on the sketch layer, removed when the draft changes or is cleared.
  useEffect(() => {
    const source = handles?.layers.sketch.getSource();
    if (!source || !draft) return;
    const marker = new Feature(new Point([draft.x3857, draft.y3857]));
    source.addFeature(marker);
    return () => source.removeFeature(marker);
  }, [handles, draft]);

  const pick = useCallback((coordinate: MapCoordinate) => setDraft(coordinate), []);
  const clear = useCallback(() => setDraft(null), []);

  return { draft, pick, clear };
}
