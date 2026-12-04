import type { BufferRadius, GeoJsonPolygon, PointDto, SpatialItem } from '../types';
import { request } from './client';

interface ItemsResult<T> {
  items: T[];
}

export const spatialApi = {
  /** Points within `radiusMeters` geodesic metres of lon/lat, nearest first (each with distanceMeters). */
  buffer: (lon: number, lat: number, radiusMeters: BufferRadius) =>
    request<ItemsResult<SpatialItem>>('/api/spatial/buffer', {
      method: 'POST',
      body: JSON.stringify({ lon, lat, radiusMeters }),
    }),

  /** Points inside (or on the edge of) a polygon; a rectangle is sent as a 5-position polygon. */
  within: (geometry: GeoJsonPolygon) =>
    request<ItemsResult<PointDto>>('/api/spatial/within', { method: 'POST', body: JSON.stringify({ geometry }) }),
};
