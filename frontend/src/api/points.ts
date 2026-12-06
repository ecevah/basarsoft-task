import type { Category, NearestPoint, PagedResult, PointDto, PointRequest } from '../types';
import { ApiError, request, requestFile, toQueryString } from './client';

export const NEAR_DUPLICATE = 'https://points.local/problems/near-duplicate';
export const DUPLICATE_CODE = 'https://points.local/problems/duplicate-code';

export interface PointQuery {
  name?: string;
  code?: string;
  category?: Category | null;
  sort?: 'name' | 'code' | 'category' | 'lat' | 'lon' | 'createdAt';
  dir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export const pointsApi = {
  list: (query: PointQuery) => request<PagedResult<PointDto>>(`/api/points${toQueryString({ ...query })}`),

  get: (id: string) => request<PointDto>(`/api/points/${id}`),

  create: (body: PointRequest, force = false) =>
    request<PointDto>(`/api/points${toQueryString({ force })}`, { method: 'POST', body: JSON.stringify(body) }),

  update: (id: string, body: PointRequest, force = false) =>
    request<PointDto>(`/api/points/${id}${toQueryString({ force })}`, { method: 'PUT', body: JSON.stringify(body) }),

  remove: (id: string) => request<void>(`/api/points/${id}`, { method: 'DELETE' }),

  /** Download link for what the table shows: same filters and order, no paging (the server sets the file name). */
  exportUrl: (query: PointQuery, format: 'geojson' | 'csv') => {
    const { page: _page, pageSize: _pageSize, ...filters } = query;
    return `/api/points/export${toQueryString({ ...filters, format })}`;
  },

  /** GeoJSON of exactly these points, in this order (a spatial result list). POST, because the list can be long. */
  exportSelection: (ids: string[]) =>
    requestFile('/api/points/export', { method: 'POST', body: JSON.stringify({ ids }) }),

  /** URL template for the OpenLayers vector source; bbox is EPSG:4326 "minLon,minLat,maxLon,maxLat". */
  featuresUrl: (bbox4326: readonly number[]) => `/api/points/features?bbox=${bbox4326.map((v) => v.toFixed(6)).join(',')}`,
};

/** The `nearest` extension of a 409 near-duplicate problem, if this error is one. */
export function nearDuplicateOf(error: unknown): NearestPoint | null {
  return error instanceof ApiError && error.status === 409 && error.type === NEAR_DUPLICATE
    ? (error.problem.nearest as NearestPoint)
    : null;
}

export function isDuplicateCode(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409 && error.type === DUPLICATE_CODE;
}
