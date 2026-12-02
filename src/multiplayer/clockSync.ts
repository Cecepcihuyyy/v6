/** NTP-style clock offset estimation (offset = serverTime - clientTime), taking the min-RTT sample. */
export interface ClockSample {
  sentAt: number;
  serverNow: number;
  receivedAt: number;
}

export function sampleOffset(s: ClockSample): { offset: number; rtt: number } {
  const rtt = Math.max(0, s.receivedAt - s.sentAt);
  return { offset: s.serverNow + rtt / 2 - s.receivedAt, rtt };
}

export function estimateClockOffset(samples: ClockSample[]): number {
  if (samples.length === 0) return 0;
  let best = sampleOffset(samples[0]);
  for (const s of samples.slice(1)) {
    const c = sampleOffset(s);
    if (c.rtt < best.rtt) best = c;
  }
  return best.offset;
}

/** Local (client) time at which a server timestamp occurs. */
export const serverToLocal = (serverMs: number, offset: number): number => serverMs - offset;
