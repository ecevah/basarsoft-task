import { useEffect, useRef } from 'react';
import MousePosition from 'ol/control/MousePosition';
import { useMap } from '../map/useMap';
import { formatBoth, toMapCoordinate } from '../map/format';
import type { MapCoordinate } from '../types';

/**
 * Bottom bar: live mouse position (OpenLayers MousePosition control) and the last clicked position, both in 4326 and
 * 3857. Its height depends only on the screen width, never on the text (see .coordinate-value in app.css): if the bar
 * grew when the first coordinate appeared, the map would shrink between a tap and its click event, and OpenLayers
 * would place that click up to ~20 px away from the finger.
 */
export function CoordinateBar({ lastClick }: { lastClick: MapCoordinate | null }) {
  const map = useMap()?.map;
  const mouseTarget = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!map || !mouseTarget.current) return;
    const control = new MousePosition({
      projection: 'EPSG:3857',
      // MousePosition writes this as HTML; it holds only formatted numbers, the same markup as <CoordinateParts>.
      coordinateFormat: (c) => {
        if (!c) return '';
        const [wgs84, mercator] = formatBoth(toMapCoordinate(c));
        return `<span class="coordinate-part">${wgs84}</span><span class="coordinate-sep" aria-hidden="true"> | </span><span class="coordinate-part">${mercator}</span>`;
      },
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
        <span className="coordinate-value" data-testid="last-click">
          {lastClick ? <CoordinateParts coordinate={lastClick} /> : '—'}
        </span>
      </div>
    </footer>
  );
}

function CoordinateParts({ coordinate }: { coordinate: MapCoordinate }) {
  const [wgs84, mercator] = formatBoth(coordinate);
  return (
    <>
      <span className="coordinate-part">{wgs84}</span>
      <span className="coordinate-sep" aria-hidden>
        {' | '}
      </span>
      <span className="coordinate-part">{mercator}</span>
    </>
  );
}
