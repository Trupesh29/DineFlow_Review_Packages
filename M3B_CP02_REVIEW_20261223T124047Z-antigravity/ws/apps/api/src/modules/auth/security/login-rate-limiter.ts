export class LoginRateLimiter {
  private readonly buckets = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly maxAttempts = 10,
    private readonly windowMs = 60_000,
    private readonly maxEntries = 10_000,
  ) {}

  checkAndRecord(key: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
    const existing = this.buckets.get(key);
    if (!existing || now >= existing.resetAt) {
      if (!existing && this.buckets.size >= this.maxEntries) {
        this.evictExpired(now);
        if (this.buckets.size >= this.maxEntries) {
          // Prefer evicting an unblocked bucket; never evict an active throttle bucket.
          let evictedUnblocked = false;
          for (const [k, v] of this.buckets.entries()) {
            if (v.count < this.maxAttempts) {
              this.buckets.delete(k);
              evictedUnblocked = true;
              break;
            }
          }
          if (!evictedUnblocked) {
            return {
              allowed: false,
              retryAfterSeconds: Math.max(1, Math.ceil(this.windowMs / 1000)),
            };
          }
        }
      }
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
      return { allowed: true, retryAfterSeconds: 0 };
    }
    if (existing.count >= this.maxAttempts) {
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
    }
    existing.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  size(): number {
    return this.buckets.size;
  }

  reset(): void {
    this.buckets.clear();
  }

  private evictExpired(now: number): void {
    for (const [k, v] of this.buckets.entries()) {
      if (now >= v.resetAt) {
        this.buckets.delete(k);
      }
    }
  }
}
