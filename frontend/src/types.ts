/** Mirrors the API contract in SPEC §4.1. Coordinates: lon/lat = EPSG:4326, x3857/y3857 = EPSG:3857 (server-computed). */

export const CATEGORIES = ['Depo', 'Bayi', 'Musteri', 'Ofis'] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  Depo: 'Depo',
  Bayi: 'Bayi',
  Musteri: 'Müşteri',
  Ofis: 'Ofis',
};

export interface PointDto {
  id: string;
  name: string;
  code: string;
  description: string | null;
  category: Category;
  lon: number;
  lat: number;
  x3857: number;
  y3857: number;
  createdAt: string;
  updatedAt: string | null;
}

/** Body of both POST and PUT: the location is editable, so create and update carry the same fields. */
export interface PointRequest {
  name: string;
  code: string;
  description: string | null;
  category: Category;
  lon: number;
  lat: number;
}

export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface NearestPoint {
  id: string;
  name: string;
  code: string;
  distanceMeters: number;
}

/** A clicked map position in both coordinate systems. */
export interface MapCoordinate {
  lon: number;
  lat: number;
  x3857: number;
  y3857: number;
}

/** A point returned by a spatial query; buffer results also carry the geodesic distance to the clicked spot. */
export type SpatialItem = PointDto & { distanceMeters?: number };

export const BUFFER_RADII = [500, 1000, 5000] as const;
export type BufferRadius = (typeof BUFFER_RADII)[number];

/** RFC 7946 Polygon, EPSG:4326, [lon, lat] positions, closed rings. */
export interface GeoJsonPolygon {
  type: 'Polygon';
  coordinates: number[][][];
}
