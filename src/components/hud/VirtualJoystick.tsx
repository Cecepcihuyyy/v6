import { useRef, useState } from 'react';
import { EventManager } from '../../systems/EventManager';

export function VirtualJoystick() {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointerId = useRef<number | null>(null);

  const maxRadius = 38;

  const updateStick = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;

    setKnob({ x: kx, y: ky });
    EventManager.emit('world:setVirtualJoystick', {
      vx: kx / maxRadius,
      vy: ky / maxRadius,
    });
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0 });
    EventManager.emit('world:setVirtualJoystick', { vx: 0, vy: 0 });
  };

  return (
    <div
      ref={baseRef}
      aria-label="Joystick gerak virtual"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        activePointerId.current = e.pointerId;
        updateStick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerId.current === e.pointerId) {
          updateStick(e.clientX, e.clientY);
        }
      }}
      onPointerUp={(e) => {
        if (activePointerId.current === e.pointerId) {
          resetStick();
        }
      }}
      onPointerCancel={resetStick}
      className="pointer-events-auto relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#0B101B]/70 border-2 border-[#D4A853]/50 flex items-center justify-center touch-none shadow-lg"
    >
      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border border-[#D4A853]/25 pointer-events-none" />
      <div
        style={{
          transform: `translate(${knob.x}px, ${knob.y}px)`,
        }}
        className="absolute w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#D4A853] border-2 border-[#FAF6EE] shadow-md pointer-events-none"
      />
    </div>
  );
}
