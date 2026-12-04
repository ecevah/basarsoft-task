import { toLonLat } from 'ol/proj';
import type { Coordinate } from 'ol/coordinate';
import type { MapCoordinate } from '../types';

/** EPSG:4326 in degrees with 6 decimals (~10 cm), lon first like GeoJSON. */
export const format4326 = (lon: number, lat: number) => `${lon.toFixed(6)}, ${lat.toFixed(6)}`;

/** EPSG:3857 in metres with 2 decimals. */
export const format3857 = (x: number, y: number) => `${x.toFixed(2)}, ${y.toFixed(2)}`;

/** A map (EPSG:3857) coordinate in both systems. The view projection is 3857, so x/y are taken as-is. */
export function toMapCoordinate(coordinate3857: Coordinate): MapCoordinate {
  const [lon, lat] = toLonLat(coordinate3857);
  return { lon, lat, x3857: coordinate3857[0], y3857: coordinate3857[1] };
}

/** A map coordinate in both systems: [EPSG:4326 text, EPSG:3857 text]. */
export const formatBoth = (c: MapCoordinate): [string, string] => [
  `${format4326(c.lon, c.lat)} (4326)`,
  `${format3857(c.x3857, c.y3857)} (3857)`,
];

const dateTimeFormat = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
/** API timestamps (ISO 8601, UTC) in the user's local time, Turkish format. */
export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));
