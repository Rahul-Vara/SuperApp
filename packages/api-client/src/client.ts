export class ApiClientError extends Error {
  public readonly status: number;
  public readonly details?: unknown;

  constructor(message: string, status = 500, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.details = details;
  }
}

export interface ApiClientConfig {
  baseUrl: string;
  getToken?: () => string | null;
  timeoutMs?: number;
  onUnauthorized?: () => void;
}

const SKIP_AUTO_REFRESH_PATHS = new Set([
  '/auth/refresh',
  '/auth/login',
  '/auth/customer/login',
  '/auth/vendor/login',
  '/auth/admin/login',
  '/auth/super-admin/login',
  '/auth/register',
  '/auth/customer/register',
  '/auth/vendor/register',
  '/auth/provider/register',
  '/auth/otp/verify',
  '/auth/password/reset',
  '/auth/logout',
  '/auth/logout-all',
]);

export class SuperAppHttpClient {
  private readonly baseUrl: string;
  private readonly getToken?: () => string | null;
  private readonly timeoutMs: number;
  private onUnauthorized?: () => void;
  private refreshInFlight: Promise<boolean> | null = null;

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.getToken = config.getToken;
    this.timeoutMs = config.timeoutMs ?? 8000;
    this.onUnauthorized = config.onUnauthorized;
  }

  setOnUnauthorizedHandler(handler?: () => void) {
    this.onUnauthorized = handler;
  }

  private async tryRefreshSession(): Promise<boolean> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    this.refreshInFlight = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const res = await fetch(`${this.baseUrl}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
          credentials: 'include',
          signal: controller.signal,
        });
        return res.ok;
      } catch {
        return false;
      } finally {
        clearTimeout(timer);
        this.refreshInFlight = null;
      }
    })();

    return this.refreshInFlight;
  }

  async request<T>(path: string, init: RequestInit = {}, canRetryAfterRefresh = true): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const headers = new Headers(init.headers);
      const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
      if (!headers.has('Content-Type') && init.body && !isFormData) {
        headers.set('Content-Type', 'application/json');
      }

      const method = (init.method ?? 'GET').toUpperCase();
      if (
        method !== 'GET' &&
        method !== 'HEAD' &&
        method !== 'OPTIONS' &&
        !headers.has('X-CSRF-Token') &&
        typeof document !== 'undefined'
      ) {
        const match = document.cookie.match(/(?:^|;\s*)superapp_csrf_token=([^;]+)/);
        if (match?.[1]) {
          headers.set('X-CSRF-Token', decodeURIComponent(match[1]));
        }
      }

      const token = this.getToken?.();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }

      const response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        credentials: init.credentials ?? 'include',
        signal: controller.signal,
      });

      const cleanPath = path.split('?')[0];
      if (response.status === 401 && canRetryAfterRefresh && !SKIP_AUTO_REFRESH_PATHS.has(cleanPath)) {
        clearTimeout(timer);
        const refreshed = await this.tryRefreshSession();
        if (refreshed) {
          return this.request<T>(path, init, false);
        }
        this.onUnauthorized?.();
      } else if (response.status === 401 && !canRetryAfterRefresh) {
        this.onUnauthorized?.();
      }

      const contentType = response.headers.get('content-type') ?? '';
      const payload = contentType.includes('application/json')
        ? await response.json()
        : await response.text();

      if (!response.ok) {
        const msg =
          typeof payload === 'object' && payload !== null && 'message' in payload
            ? String((payload as { message: unknown }).message)
            : `Request failed with status ${response.status}`;
        throw new ApiClientError(msg, response.status, payload);
      }

      return payload as T;
    } catch (error) {
      if (error instanceof ApiClientError) throw error;
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new ApiClientError('Request timed out', 408);
      }
      throw new ApiClientError(
        error instanceof Error ? error.message : 'Network connection failed',
        0,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
