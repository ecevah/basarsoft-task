import { useEffect, useRef } from 'react';
import { createMap } from './createMap';
import { unByKey } from 'ol/Observable';
import { createLayers, declusterAtHighZoom } from './layers';
import { useRegisterMap } from './useMap';

/** Owns the map's DOM target. Children are rendered on top of the map (popup, result panel). */
export function MapView({ children }: { children?: React.ReactNode }) {
  const targetRef = useRef<HTMLDivElement>(null);
  const registerMap = useRegisterMap();

  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;

    const layers = createLayers();
    const map = createMap(target, layers);
    const declusterKey = declusterAtHighZoom(map, layers);
    registerMap({ map, layers });

    // Dev-only handle for lifecycle checks in the console, e.g. window.__map.getInteractions().getLength().
    if (import.meta.env.DEV) (window as unknown as { __map?: unknown }).__map = map;

    return () => {
      registerMap(null);
      unByKey(declusterKey);
      map.setTarget(undefined); // detach the viewport from the div
      map.dispose(); // release listeners, controls and interactions
    };
  }, [registerMap]);

  return (
    <div className="map-area">
      <div ref={targetRef} className="map" data-testid="map" />
      {children}
    </div>
  );
}
