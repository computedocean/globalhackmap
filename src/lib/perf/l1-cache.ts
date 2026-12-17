import "server-only";

interface Entry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Bounded per-instance L1 TTL cache with in-flight request deduplication.
 * Skipped during production builds and unit tests so prerendering and mocked tests always observe fresh values.
 */
export class L1Cache<T> {
  private readonly entries = new Map<string, Entry<T>>();
  private readonly pending = new Map<string, Promise<T>>();

  constructor(private readonly maxEntries = 200) {}

  private enabled(): boolean {
    return process.env.NEXT_PHASE !== "phase-production-build" && process.env.NODE_ENV !== "test" && !process.env.VITEST;
  }

  get(key: string): { hit: true; value: T } | { hit: false } {
    if (!this.enabled()) return { hit: false };
    const entry = this.entries.get(key);
    if (!entry) return { hit: false };
    if (entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return { hit: false };
    }
    return { hit: true, value: entry.value };
  }

  set(key: string, value: T, ttlMs: number): void {
    if (!this.enabled() || ttlMs <= 0) return;
    if (this.entries.has(key)) this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: Date.now() + ttlMs });
    if (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
  }

  async getOrLoad(key: string, loader: () => Promise<T>, ttlMs: number | ((value: T) => number)): Promise<T> {
    if (!this.enabled()) return loader();
    const cached = this.get(key);
    if (cached.hit) return cached.value;
    const inflight = this.pending.get(key);
    if (inflight) return inflight;
    const promise = loader()
      .then((value) => {
        const ms = typeof ttlMs === "function" ? ttlMs(value) : ttlMs;
        if (ms > 0) this.set(key, value, ms);
        return value;
      })
      .finally(() => {
        this.pending.delete(key);
      });
    this.pending.set(key, promise);
    return promise;
  }
}
