import { useEffect, useLayoutEffect, useRef } from 'react';
import type MapBrowserEvent from 'ol/MapBrowserEvent';
import { unByKey } from 'ol/Observable';
import { useMap } from '../map/useMap';

/**
 * The single `singleclick` listener of the app. It is registered once per map instance; the handler is read
 * through a ref, so re-renders (new handler closures) never add a second listener. The caller decides, based
 * on the active tool, what a click means.
 */
export function useMapClick(handler: (event: MapBrowserEvent<PointerEvent>) => void) {
  const map = useMap()?.map;
  const handlerRef = useRef(handler);

  useLayoutEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    if (!map) return;
    const key = map.on('singleclick', (event) => handlerRef.current(event as MapBrowserEvent<PointerEvent>));
    return () => unByKey(key);
  }, [map]);
}
