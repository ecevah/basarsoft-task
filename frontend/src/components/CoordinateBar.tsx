import { useEffect, useRef } from 'react';
import MousePosition from 'ol/control/MousePosition';
import { useMap } from '../map/useMap';
import { formatBoth, toMapCoordinate } from '../map/format';
import type { MapCoordinate } from '../types';

/** Bottom bar: live mouse position (OpenLayers MousePosition control) and the last clicked position, both in 4326 and 3857. */
export function CoordinateBar({ lastClick }: { lastClick: MapCoordinate | null }) {
  const map = useMap()?.map;
  const mouseTarget = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!map || !mouseTarget.current) return;
    const control = new MousePosition({
      projection: 'EPSG:3857',
      coordinateFormat: (c) => (c ? formatBoth(toMapCoordinate(c)) : ''),
      target: mouseTarget.current,
      className: 'mouse-position',
      placeholder: 'haritanın üzerinde değil',
    });
    map.addControl(control);
    return () => {
      map.removeControl(control);
    };
  }, [map]);

  return (
    <footer className="coordinate-bar">
      <div className="coordinate-item">
        <span className="coordinate-label">Mouse</span>
        <span ref={mouseTarget} className="coordinate-value" />
      </div>
      <div className="coordinate-item">
        <span className="coordinate-label">Son tıklama</span>
        <span className="coordinate-value" data-testid="last-click">{lastClick ? formatBoth(lastClick) : '—'}</span>
      </div>
    </footer>
  );
}
