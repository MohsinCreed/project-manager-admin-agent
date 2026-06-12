// Tiny fetch wrapper. All calls go to /api/* (proxied by Vite to the backend).

const BASE = "/api";

function qs(query?: Record<string, string | undefined>): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== "") params.set(k, v);
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

async function request<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error((data && data.error) || `${res.status} ${res.statusText}`);
  }
  return data as T;
}

async function upload<T = any>(path: string, form: FormData): Promise<T> {
  // No Content-Type header: the browser sets the multipart boundary itself.
  const res = await fetch(`${BASE}${path}`, { method: "POST", body: form });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error((data && data.error) || `${res.status} ${res.statusText}`);
  }
  return data as T;
}

export const api = {
  list: <T = any>(path: string, query?: Record<string, string | undefined>) =>
    request<T[]>("GET", `${path}${qs(query)}`),
  get: <T = any>(path: string, id: string) => request<T>("GET", `${path}/${id}`),
  create: <T = any>(path: string, body: unknown) => request<T>("POST", path, body),
  update: <T = any>(path: string, id: string, body: unknown) =>
    request<T>("PATCH", `${path}/${id}`, body),
  remove: (path: string, id: string) => request("DELETE", `${path}/${id}`),
  upload,
};
