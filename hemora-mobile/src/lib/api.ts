import { clearSession, loadSession, updateTokens } from "@/lib/auth-storage";

const DEFAULT_BASE_URL = "http://localhost:5000";

export function getApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  return (envUrl && envUrl.trim() ? envUrl.trim() : DEFAULT_BASE_URL).replace(/\/+$/, "");
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  onUnauthorized = handler;
}

// Single-flight refresh promise prevents parallel 401s from triggering
// backend refresh-token reuse detection (which revokes all user sessions).
let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const session = await loadSession();
      if (!session?.refreshToken) return null;

      const res = await fetch(`${getApiBaseUrl()}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: session.refreshToken }),
      });

      if (!res.ok) {
        return null;
      }

      const data = (await res.json()) as {
        access_token: string;
        refresh_token: string;
      };

      await updateTokens(data.access_token, data.refresh_token);
      return data.access_token;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export interface FetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  auth?: boolean;
  timeoutMs?: number;
  retryOn401?: boolean;
}

export async function hemoraFetch<T>(
  path: string,
  options: FetchOptions = {}
): Promise<T> {
  const {
    auth = true,
    timeoutMs = 12_000,
    retryOn401 = true,
    body,
    headers: customHeaders,
    ...rest
  } = options;

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(customHeaders as Record<string, string>),
  };

  if (auth) {
    const session = await loadSession();
    if (session?.accessToken) {
      headers.Authorization = `Bearer ${session.accessToken}`;
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const url = path.startsWith("http") ? path : `${getApiBaseUrl()}${path}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers,
      body: isFormData
        ? (body as FormData)
        : body !== undefined
          ? JSON.stringify(body)
          : undefined,
      signal: controller.signal,
    });
  } catch (err: any) {
    if (err?.name === "AbortError") {
      throw new ApiError("Request timed out. Please check your connection.", 408);
    }
    throw new ApiError("Unable to reach server. Please check your connection.", 0);
  } finally {
    clearTimeout(timeoutId);
  }

  // On 401 with auth enabled, attempt a single-flight token refresh and retry once
  if (response.status === 401 && auth && retryOn401) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      return hemoraFetch<T>(path, {
        ...options,
        retryOn401: false,
      });
    }
    await clearSession();
    onUnauthorized?.();
    throw new ApiError("Your session has expired. Please sign in again.", 401);
  }

  const contentType = response.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json().catch(() => null) : await response.text().catch(() => null);

  if (!response.ok) {
    const message =
      (payload && typeof payload === "object" && "error" in payload && String((payload as any).error)) ||
      (payload && typeof payload === "object" && "message" in payload && String((payload as any).message)) ||
      `Request failed (${response.status})`;
    // Never silently return [] on 403 — always surface typed ApiError
    throw new ApiError(message, response.status, payload);
  }

  return payload as T;
}
