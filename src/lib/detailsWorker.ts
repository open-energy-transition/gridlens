// Fetches and parses the catalogue's details (17 MB of long texts) off the main thread, then hands them over in small
// chunks: each chunk is its own short task on the main thread, so reading them never blocks scrolling for long.
const CHUNK = 400;
const scope = self as unknown as { postMessage(m: unknown): void; onmessage: ((e: MessageEvent<string>) => void) | null };

scope.onmessage = async (e) => {
  try {
    const r = await fetch(e.data);
    if (!r.ok) throw new Error(`details: ${r.status}`);
    const rows = (await r.json()) as unknown[];
    for (let i = 0; i < rows.length; i += CHUNK) scope.postMessage({ start: i, rows: rows.slice(i, i + CHUNK) });
    scope.postMessage({ done: rows.length });
  } catch (err) {
    scope.postMessage({ error: String((err as Error)?.message ?? err) });
  }
};
