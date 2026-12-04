import { useEffect } from 'react';
import { useMap } from '../map/useMap';

/** Crosshair over the map while a picking/drawing tool is active; removed again by the effect's cleanup. */
export function useCrosshairCursor(active: boolean) {
  const viewport = useMap()?.map.getViewport();

  useEffect(() => {
    if (!viewport || !active) return;
    viewport.classList.add('cursor-crosshair');
    return () => viewport.classList.remove('cursor-crosshair');
  }, [viewport, active]);
}
