export async function readJsonSafe<T = Record<string, unknown>>(
  resp: Response
): Promise<T> {
  const text = await resp.text();
  if (!text) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      resp.ok
        ? "Server noto'g'ri javob qaytardi."
        : `Server xatoligi (${resp.status}). Iltimos, qayta urinib ko'ring.`
    );
  }
}

export async function postJson<T = Record<string, unknown>>(
  url: string,
  body: unknown,
  timeoutMs = 35000
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await readJsonSafe<T & { error?: string }>(resp);
    if (!resp.ok) {
      throw new Error(data.error || `Server xatoligi (${resp.status}).`);
    }
    return data;
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      throw new Error("Javob olish vaqti tugadi. Iltimos, qayta urinib ko'ring.");
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}
