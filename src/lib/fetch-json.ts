/**
 * Walks a JSON value and converts any `createdAt` / `updatedAt` / `startedAt`
 * / `completedAt` string fields into Date objects, so the client receives
 * data shapes compatible with Prisma types.
 */
function revive(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(revive);
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (
        (k === "createdAt" ||
          k === "updatedAt" ||
          k === "startedAt" ||
          k === "completedAt") &&
        typeof v === "string"
      ) {
        out[k] = new Date(v);
      } else {
        out[k] = revive(v);
      }
    }
    return out;
  }
  return value;
}

/** Fetch wrapper: adds JSON headers, throws on non-2xx, revives dates. */
export async function fetchJson<T>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  const json = await res.json();
  return revive(json) as T;
}
