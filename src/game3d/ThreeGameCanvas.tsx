/**
 * ThreeGameCanvas: thin React wrapper around the 3D engine (see ./core/GameEngine.ts).
 * It only mounts the canvas, forwards the latest props to the engine through a ref and
 * renders the cutscene overlay. All rendering / gameplay logic lives in src/game3d/core/.
 */
import { useEffect, useRef, useState } from 'react';
import type { PlayerAvatarGender } from '../types/game';
import { CutsceneOverlay, type CutsceneUiState } from './CutsceneOverlay';
import { initialCutsceneUi } from './core/CutsceneDirector';
import { GameEngine, type GameEngineApi } from './core/GameEngine';
import type { GameRole, LiveProps } from './core/types';

interface ThreeGameCanvasProps {
  initialTileX: number;
  initialTileY: number;
  playerGender: PlayerAvatarGender;
  playerName: string;
  collectedRelics: string[];
  cutsceneActive: boolean;
  onCutsceneFinished: () => void;
  /** 'student' (default) walks the world; 'teacher' flies the drone camera. */
  role?: GameRole;
  /** Called once the engine is running (and with null on unmount); gives access to remote players / drone. */
  onEngineReady?: (api: GameEngineApi | null) => void;
}

export function ThreeGameCanvas({
  initialTileX,
  initialTileY,
  playerGender,
  playerName,
  collectedRelics,
  cutsceneActive,
  onCutsceneFinished,
  role = 'student',
  onEngineReady,
}: ThreeGameCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // Latest props, read by the engine every frame (so the engine never has to re-mount).
  const liveRef = useRef<LiveProps>({
    cutsceneActive,
    playerGender,
    playerName,
    collected: new Set(collectedRelics),
    initialTile: { x: initialTileX, y: initialTileY },
    onCutsceneFinished,
  });
  liveRef.current = {
    cutsceneActive,
    playerGender,
    playerName,
    collected: new Set(collectedRelics),
    initialTile: { x: initialTileX, y: initialTileY },
    onCutsceneFinished,
  };

  const roleRef = useRef(role);
  roleRef.current = role;
  const onEngineReadyRef = useRef(onEngineReady);
  onEngineReadyRef.current = onEngineReady;

  const [cutsceneUi, setCutsceneUi] = useState<CutsceneUiState>(() =>
    initialCutsceneUi(playerName)
  );

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const engine = new GameEngine({
      container,
      live: liveRef,
      role: roleRef.current,
      onCutsceneUi: setCutsceneUi,
    });
    engineRef.current = engine;
    onEngineReadyRef.current?.(engine);

    return () => {
      onEngineReadyRef.current?.(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setRole(role);
  }, [role]);

  return (
    <div className="fixed inset-0 z-0 select-none overflow-hidden">
      <div
        ref={hostRef}
        data-testid="three-canvas-host"
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Cinematic opening: letterbox, fades, title card, typewriter captions, skip / next */}
      {cutsceneActive && role === 'student' && (
        <CutsceneOverlay
          ui={cutsceneUi}
          onSkip={() => engineRef.current?.skipCutscene()}
          onNext={() => engineRef.current?.nextCutsceneBeat()}
        />
      )}
    </div>
  );
}
