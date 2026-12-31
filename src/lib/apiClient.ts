const API_ENDPOINT = process.env.NEXT_PUBLIC_API_BASE || "/api/index.php";

let csrfToken = "";

export function setCsrfToken(token: string) {
  csrfToken = token || "";
}

export function getCsrfToken(): string {
  return csrfToken;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function buildUrl(action: string, params?: Record<string, string>) {
  const qs = new URLSearchParams({ action, ...(params || {}) });
  return `${API_ENDPOINT}?${qs.toString()}`;
}

export async function apiGet<T = Record<string, unknown>>(
  action: string,
  params?: Record<string, string>
): Promise<T> {
  const res = await fetch(buildUrl(action, params), {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
    },
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    throw new ApiError(res.status, `Phản hồi máy chủ không hợp lệ (HTTP ${res.status}).`);
  }
  if (!res.ok || data.ok === false) {
    const msg = typeof data.error === "string" ? data.error : `Lỗi máy chủ (HTTP ${res.status}).`;
    throw new ApiError(res.status, msg);
  }
  if (typeof data.csrf_token === "string") {
    csrfToken = data.csrf_token;
  }
  return data as T;
}

export async function apiPost<T = Record<string, unknown>>(
  action: string,
  body: Record<string, unknown> = {}
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (csrfToken) {
    headers["X-CSRF-Token"] = csrfToken;
  }
  const res = await fetch(buildUrl(action), {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers,
    body: JSON.stringify(body),
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    throw new ApiError(res.status, `Phản hồi máy chủ không hợp lệ (HTTP ${res.status}).`);
  }
  if (!res.ok || data.ok === false) {
    const msg = typeof data.error === "string" ? data.error : `Lỗi máy chủ (HTTP ${res.status}).`;
    throw new ApiError(res.status, msg);
  }
  if (typeof data.csrf_token === "string") {
    csrfToken = data.csrf_token;
  }
  return data as T;
}
