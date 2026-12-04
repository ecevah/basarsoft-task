import { useEffect } from 'react';
import { unByKey } from 'ol/Observable';
import { useMap } from '../map/useMap';

/** With no tool active, show a pointer over clickable points/clusters. Removed with its listener when disabled. */
export function usePointerCursor(enabled: boolean) {
  const handles = useMap();

  useEffect(() => {
    if (!handles || !enabled) return;
    const { map, layers } = handles;
    const viewport = map.getViewport();
    const key = map.on('pointermove', (event) => {
      if (event.dragging) return;
      const hit = map.hasFeatureAtPixel(event.pixel, { layerFilter: (l) => l === layers.points, hitTolerance: 4 });
      viewport?.classList.toggle('cursor-pointer', hit);
    });
    return () => {
      unByKey(key);
      viewport?.classList.remove('cursor-pointer');
    };
  }, [handles, enabled]);
}
