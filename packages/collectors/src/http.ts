// One polite HTTP client for all collectors: a fixed gap between calls and retries.
const AGENT = "moneta-collector/0.1";
const ATTEMPTS = 5;
const lastCall = new Map<string, number>();

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

class Refused extends Error {}

/**
 * Waits until at least `gap` milliseconds have passed since the last call to this host.
 * `read` runs inside the retry loop, so a connection dropped halfway is tried again too.
 * A "too many requests" answer that does not say how long to wait is waited out: these limits are
 * counted over several minutes.
 */
export async function request<T>(
  url: string,
  gap: number,
  read: (response: Response) => Promise<T>,
  headers: Record<string, string> = {},
): Promise<T> {
  const host = new URL(url).host;
  for (let attempt = 1; ; attempt++) {
    const wait = (lastCall.get(host) ?? 0) + gap - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall.set(host, Date.now());
    let retryAfter = 0;
    let limited = false;
    try {
      const response = await fetch(url, { headers: { ...headers, "user-agent": AGENT }, signal: AbortSignal.timeout(180_000) });
      if (response.ok) return await read(response);
      retryAfter = Number(response.headers.get("retry-after") ?? 0) * 1000;
      limited = response.status === 429;
      const message = `${response.status} from ${url}`;
      // Asking again will not change a 404 or a 403.
      if (response.status !== 429 && response.status < 500) throw new Refused(message);
      throw new Error(message);
    } catch (error) {
      if (error instanceof Refused || attempt === ATTEMPTS) throw error;
      // Thirty seconds more each time adds up to five minutes over the attempts.
      await sleep(retryAfter || attempt * (limited ? 30_000 : 5000));
    }
  }
}

export const getJson = <T>(url: string, gap: number, headers?: Record<string, string>) =>
  request(url, gap, (response) => response.json() as Promise<T>, headers);
