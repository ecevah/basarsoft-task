/**
 * Thin fetch wrapper. Every non-2xx response from the API is RFC 7807 ProblemDetails; it is turned into an
 * ApiError so callers can branch on status/type (e.g. 409 near-duplicate) and show field errors (400).
 */

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  errors?: Record<string, string[]>;
  traceId?: string;
  [extension: string]: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly type?: string;
  readonly title?: string;
  readonly detail?: string;
  readonly errors: Record<string, string[]>;
  readonly problem: ProblemDetails;

  constructor(status: number, problem: ProblemDetails) {
    super(problem.detail ?? problem.title ?? `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.type = problem.type;
    this.title = problem.title;
    this.detail = problem.detail;
    this.errors = problem.errors ?? {};
    this.problem = problem;
  }

  /** status 0 = the request never got an HTTP response (backend down, proxy unreachable). */
  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

export const NETWORK_ERROR_MESSAGE = 'Sunucuya ulaşılamıyor. Backend çalışıyor mu?';

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: { Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}), ...init?.headers },
    });
  } catch {
    // fetch only rejects on network failure (TypeError: Failed to fetch), never on HTTP status.
    throw new ApiError(0, { title: NETWORK_ERROR_MESSAGE });
  }

  if (!response.ok) {
    throw new ApiError(response.status, await readProblem(response));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

async function readProblem(response: Response): Promise<ProblemDetails> {
  try {
    return (await response.json()) as ProblemDetails;
  } catch {
    // e.g. the Vite/nginx proxy answering 502 with an HTML page while the API is down
    return {
      status: response.status,
      title: response.status >= 502 ? NETWORK_ERROR_MESSAGE : `Beklenmeyen yanıt (HTTP ${response.status})`,
    };
  }
}

export function toQueryString(params: Record<string, string | number | boolean | null | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}
