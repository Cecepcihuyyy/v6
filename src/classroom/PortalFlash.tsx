import { useEffect, useState } from 'react';
import { PORTAL_FX_MS, PORTAL_SWITCH_AT } from '../game3d/core/PortalFx';

/** White-teal flash that peaks exactly when the engine swaps Baghdad for the exam hall. */
export function PortalFlash({ trigger }: { trigger: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!trigger) return;
    setOn(true);
    const t = window.setTimeout(() => setOn(false), PORTAL_FX_MS + 100);
    return () => window.clearTimeout(t);
  }, [trigger]);
  if (!on) return null;
  const peak = Math.round(PORTAL_SWITCH_AT * 100);
  return (
    <>
      <style>{`@keyframes portalFlash{0%{opacity:0}${Math.max(1, peak - 12)}%{opacity:.15}${peak}%{opacity:1}100%{opacity:0}}`}</style>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[55] bg-gradient-to-b from-white to-teal-200"
        style={{ animation: `portalFlash ${PORTAL_FX_MS}ms ease-in-out forwards` }}
      />
    </>
  );
}
