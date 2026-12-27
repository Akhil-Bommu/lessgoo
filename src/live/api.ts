const TOKEN_KEY = 'lessgoo_live_token';

const RAW_API_URL = (import.meta.env?.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const API_BASE_URL = RAW_API_URL || '/api/v1';

export class ApiError extends Error {
  code: string;
  status: number;
  fields: Record<string, string[]>;

  constructor(code: string, message: string, status: number, fields: Record<string, string[]> = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.fields = fields;
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    auth?: boolean;
  } = {}
): Promise<T> {
  const { method = 'GET', body, auth = true } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (auth) {
    const token = getStoredToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('network_error', 'Internet connection failed. Please retry.', 0);
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // empty body
  }

  if (!res.ok) {
    const code = typeof data.code === 'string' ? data.code : 'error';
    const message = typeof data.message === 'string' ? data.message : 'Something went wrong.';
    const fields = (data.fields as Record<string, string[]>) || {};
    if (res.status === 401 && auth && code !== 'invalid_credentials') {
      setStoredToken(null);
      onUnauthorized?.();
    }
    throw new ApiError(code, message, res.status, fields);
  }

  return data as T;
}
