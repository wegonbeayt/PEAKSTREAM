/** Requests that one client may make per minute, by how much work they cause. */
const LIMITS = {
  /** One answer can cost about forty upstream requests. */
  catalog: 60,
  scrape: 30,
  /** Tries up to fifty players, one after another. */
  scrapeAuto: 10,
  playlist: 240,
  /** Video arrives in small pieces, and a download asks for them back to back. */
  media: 1800,
  subtitles: 60,
  metadata: 120
} as const;

export type RateLimitGroup = keyof typeof LIMITS;

const WINDOW_MS = 60_000;
const MAX_CLIENTS = 20_000;

/** An IPv6 customer owns at least a /64, so the whole block counts as one client. */
function clientKey(address: string | undefined): string {
  if (!address) return "unknown";
  if (!address.includes(":")) return address;
  const [head = "", tail] = address.toLowerCase().split("::");
  const parts = head.split(":").filter(Boolean);
  return (tail === undefined ? parts : [...parts, "0", "0", "0", "0"]).slice(0, 4).join(":");
}

/**
 * Counts requests in this instance's memory. Instances do not share counts, so the host's own
 * firewall has to hold the limit across all of them.
 */
export function createRateLimiter(now: () => number = Date.now) {
  const windows = new Map<string, { count: number; ends: number }>();

  return (group: RateLimitGroup, address: string | undefined): Response | null => {
    const key = `${group}|${clientKey(address)}`;
    const time = now();
    let window = windows.get(key);
    if (!window || window.ends <= time) {
      window = { count: 0, ends: time + WINDOW_MS };
      windows.delete(key);
      windows.set(key, window);
      for (const [oldest, { ends }] of windows) {
        if (windows.size <= MAX_CLIENTS && ends > time) break;
        windows.delete(oldest);
      }
    }
    window.count += 1;
    if (window.count <= LIMITS[group]) return null;
    return Response.json(
      { message: "Too many requests. Try again in a minute." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(Math.ceil((window.ends - time) / 1000))
        }
      }
    );
  };
}

export const limitRequests = createRateLimiter();

/** Runs at most `active` tasks at once and lets `waiting` more queue. Others are turned away. */
export function createGate(active: number, waiting: number) {
  let running = 0;
  const queue: Array<() => void> = [];

  return async <T>(task: () => Promise<T>): Promise<T> => {
    if (running >= active) {
      if (queue.length >= waiting) throw new BusyError();
      await new Promise<void>((resolve) => queue.push(resolve));
    } else {
      running += 1;
    }
    try {
      return await task();
    } finally {
      const next = queue.shift();
      if (next) next();
      else running -= 1;
    }
  };
}

/** Counts streams that are open at the same time, per client and in total. */
export function createStreamCounter(perClient: number, total: number) {
  const open = new Map<string, number>();
  let all = 0;

  return (address: string | undefined): (() => void) => {
    const key = clientKey(address);
    const count = open.get(key) ?? 0;
    if (count >= perClient || all >= total) throw new BusyError();
    open.set(key, count + 1);
    all += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      all -= 1;
      const left = (open.get(key) ?? 1) - 1;
      if (left > 0) open.set(key, left);
      else open.delete(key);
    };
  };
}

export class BusyError extends Error {
  constructor() {
    super("The server is busy");
    this.name = "BusyError";
  }
}
