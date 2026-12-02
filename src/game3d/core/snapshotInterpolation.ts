/**
 * Snapshot interpolation for remote players (Three.js-free so it is unit-testable).
 *
 * Network snapshots arrive at a low rate (10-20 Hz). The renderer samples the buffer at
 * `now - interpolationDelay`, which almost always lies between two received snapshots, so
 * remote avatars move smoothly instead of jumping. If the buffer runs dry we extrapolate
 * briefly along the last velocity and then hold the last known pose.
 */
import { lerpAngle } from './math';

export interface PoseSample {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

interface TimedPose extends PoseSample {
  t: number;
}

export interface SnapshotBufferOptions {
  /** Max stored snapshots. */
  maxLength?: number;
  /** Max time (ms) we extrapolate beyond the newest snapshot. */
  maxExtrapolateMs?: number;
  /** Segments longer than this (meters) are treated as teleports: no interpolation. */
  snapDistance?: number;
}

export class SnapshotBuffer {
  private readonly buf: TimedPose[] = [];
  private readonly maxLength: number;
  private readonly maxExtrapolateMs: number;
  private readonly snapDistance: number;

  constructor(opts: SnapshotBufferOptions = {}) {
    this.maxLength = opts.maxLength ?? 32;
    this.maxExtrapolateMs = opts.maxExtrapolateMs ?? 220;
    this.snapDistance = opts.snapDistance ?? 10;
  }

  get length(): number {
    return this.buf.length;
  }

  clear(): void {
    this.buf.length = 0;
  }

  latest(): PoseSample | null {
    const last = this.buf[this.buf.length - 1];
    return last ? { x: last.x, y: last.y, z: last.z, yaw: last.yaw } : null;
  }

  /** Insert a snapshot (kept sorted by time; a snapshot with an identical time replaces). */
  push(t: number, pose: PoseSample): void {
    const entry: TimedPose = { t, x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw };
    let i = this.buf.length;
    while (i > 0 && this.buf[i - 1].t > t) i -= 1;
    if (i > 0 && this.buf[i - 1].t === t) {
      this.buf[i - 1] = entry;
    } else {
      this.buf.splice(i, 0, entry);
    }
    if (this.buf.length > this.maxLength) {
      this.buf.splice(0, this.buf.length - this.maxLength);
    }
  }

  /** Pose at `renderTime`, or null when no snapshot was ever received. */
  sample(renderTime: number): PoseSample | null {
    const n = this.buf.length;
    if (n === 0) return null;
    const first = this.buf[0];
    if (n === 1 || renderTime <= first.t) {
      return { x: first.x, y: first.y, z: first.z, yaw: first.yaw };
    }

    const last = this.buf[n - 1];
    if (renderTime >= last.t) {
      const prev = this.buf[n - 2];
      const span = last.t - prev.t;
      const ahead = Math.min(renderTime - last.t, this.maxExtrapolateMs);
      const dist = Math.hypot(last.x - prev.x, last.z - prev.z);
      if (span <= 0 || dist > this.snapDistance) {
        return { x: last.x, y: last.y, z: last.z, yaw: last.yaw };
      }
      const k = ahead / span;
      return {
        x: last.x + (last.x - prev.x) * k,
        y: last.y + (last.y - prev.y) * k,
        z: last.z + (last.z - prev.z) * k,
        yaw: last.yaw,
      };
    }

    // renderTime is strictly inside the buffer: find the surrounding pair.
    let hi = 1;
    while (hi < n - 1 && this.buf[hi].t < renderTime) hi += 1;
    const a = this.buf[hi - 1];
    const b = this.buf[hi];
    const span = b.t - a.t;
    const k = span > 0 ? (renderTime - a.t) / span : 1;

    if (Math.hypot(b.x - a.x, b.z - a.z) > this.snapDistance) {
      const src = k >= 0.5 ? b : a;
      return { x: src.x, y: src.y, z: src.z, yaw: src.yaw };
    }
    return {
      x: a.x + (b.x - a.x) * k,
      y: a.y + (b.y - a.y) * k,
      z: a.z + (b.z - a.z) * k,
      yaw: lerpAngle(a.yaw, b.yaw, k),
    };
  }
}
