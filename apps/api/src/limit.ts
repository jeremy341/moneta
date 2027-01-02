// How often one visitor may call. Counts are kept in memory: they start over when the server
// restarts, and several servers would each count for themselves.

/** Any `seconds` long stretch of time holds at most `limit` calls from one visitor. */
function counter(limit: number, seconds: number) {
  const window = seconds * 1000;
  const calls = new Map<string, number[]>();
  // Forget visitors who have gone quiet, so the list does not grow for ever.
  setInterval(() => {
    const before = Date.now() - window;
    for (const [key, times] of calls) if (times.at(-1)! <= before) calls.delete(key);
  }, window).unref();

  return (key: string) => {
    const now = Date.now();
    const times = (calls.get(key) ?? []).filter((time) => time > now - window);
    // A refused call is not counted, so waiting always works.
    const allowed = times.length < limit;
    if (allowed) times.push(now);
    calls.set(key, times);
    /** Seconds until the oldest call stops counting. */
    const reset = Math.ceil((times[0]! + window - now) / 1000);
    return {
      allowed,
      reset,
      headers: {
        "x-ratelimit-limit": String(limit),
        "x-ratelimit-remaining": String(limit - times.length),
        "x-ratelimit-reset": String(reset),
        ...(allowed ? {} : { "retry-after": String(reset) }),
      } as Record<string, string>,
    };
  };
}

/** Every API call. */
export const requests = counter(60, 60);
/** Whole-file downloads, from the API and from the website, counted together. */
export const downloads = counter(10, 60 * 60);

export const refusal = (reset: number) => ({
  error: { code: "rate_limited", message: `Too many requests. Try again in ${reset} seconds.`, param: null },
});

/**
 * An IPv4 address as it is. An IPv6 address by its first 64 bits: one connection gets that whole
 * block, so changing the rest of the address does not start a new count.
 */
export function network(address: string) {
  const text = address.toLowerCase().split("%")[0]!;
  const v4 = /^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/.exec(text);
  if (v4) return v4[1]!;
  if (!text.includes(":")) return text;
  const [head = "", tail] = text.split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const groups = tail === undefined ? start : [...start, ...Array<string>(Math.max(0, 8 - start.length - end.length)).fill("0"), ...end];
  return `${groups.slice(0, 4).map((group) => parseInt(group || "0", 16).toString(16)).join(":")}::/64`;
}

/**
 * Who is calling. Anyone can send an X-Forwarded-For header, so it is only read when
 * API_TRUSTED_PROXIES says how many proxies of ours stand in front. The address those added is
 * then counted from the end, and whatever the caller put before it is ignored.
 */
export function visitor(forwardedFor: string | null | undefined, address: string | undefined) {
  const proxies = Number(process.env.API_TRUSTED_PROXIES) || 0;
  const chain = (forwardedFor ?? "").split(",").map((part) => part.trim()).filter(Boolean);
  const forwarded = proxies > 0 ? chain[chain.length - proxies] : undefined;
  return network(forwarded || address || "unknown");
}
