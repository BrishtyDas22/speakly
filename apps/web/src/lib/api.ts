const UNREACHABLE = "We couldn't reach the server. Please try again.";

/** An error answer from the API: `{ error: { code, message, field? } }`. */
export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    readonly field?: string,
  ) {
    super(message);
  }
}

/** Calls the API through the `/api` rewrite, so the session cookie stays on our own origin. */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? "GET",
      headers: init.body === undefined ? undefined : { "content-type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: "same-origin",
    });
  } catch {
    throw new ApiClientError(UNREACHABLE, "unreachable", 0);
  }
  if (res.status === 204) return undefined as T;
  let data: { error?: { code?: string; message?: string; field?: string } } | undefined;
  try {
    data = (await res.json()) as typeof data;
  } catch {
    throw new ApiClientError(UNREACHABLE, "unreachable", res.status);
  }
  if (!res.ok) {
    const e = data?.error;
    if (!e?.code) throw new ApiClientError(UNREACHABLE, "unreachable", res.status);
    throw new ApiClientError(e.message ?? UNREACHABLE, e.code, res.status, e.field);
  }
  return data as T;
}
