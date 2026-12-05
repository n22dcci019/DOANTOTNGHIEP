export interface Clock { monotonic(): number; utc(): number; }
export class RealClock implements Clock {
  private readonly origin = performance.now();
  monotonic() { return Math.floor(performance.now() - this.origin); }
  utc() { return Date.now(); }
}
export class VirtualClock implements Clock {
  constructor(private wall = Date.now(), private elapsed = 0) {}
  monotonic() { return this.elapsed; }
  utc() { return this.wall; }
  advance(ms: number) {
    if (!Number.isSafeInteger(ms) || ms < 0) throw new Error('Invalid clock advance');
    this.elapsed += ms; this.wall += ms;
  }
}
