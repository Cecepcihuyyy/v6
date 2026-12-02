import { useEffect, useState } from 'react';
import { VirtualJoystick } from '../components/hud/VirtualJoystick';
import type { GameEngineApi } from '../game3d/core/GameEngine';

/** True on phones/tablets (touch pointer) or narrow screens. Same rule as the solo HUD. */
export function useTouchViewport(): boolean {
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    const check = () => setTouch(window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
  return touch;
}

/** Student: walking joystick for the lobby classroom and the exam hall (the solo HUD only exists in Baghdad). */
export function StudentTouchJoystick() {
  return (
    <div className="pointer-events-none fixed bottom-4 left-4 z-30" data-testid="class-joystick">
      <VirtualJoystick />
    </div>
  );
}

/** Teacher: fly the drone from a touch screen (joystick = move, buttons = up / down). */
export function TeacherTouchPad({ getEngine }: { getEngine: () => GameEngineApi | null }) {
  const vertical = (dir: -1 | 0 | 1) => () => getEngine()?.drone.setTouchVertical(dir);
  const btn =
    'pointer-events-auto flex h-12 w-12 select-none items-center justify-center rounded-full border border-[#D4A853]/60 bg-[#0B101B]/80 text-xl font-bold text-[#FDE68A] touch-none active:bg-[#D4A853]/30';
  return (
    <div className="pointer-events-none flex items-end gap-3" data-testid="teacher-touchpad">
      <VirtualJoystick />
      <div className="flex flex-col gap-2">
        <button type="button" aria-label="Naik" className={btn}
          onPointerDown={vertical(1)} onPointerUp={vertical(0)} onPointerCancel={vertical(0)} onPointerLeave={vertical(0)}>▲</button>
        <button type="button" aria-label="Turun" className={btn}
          onPointerDown={vertical(-1)} onPointerUp={vertical(0)} onPointerCancel={vertical(0)} onPointerLeave={vertical(0)}>▼</button>
      </div>
    </div>
  );
}
