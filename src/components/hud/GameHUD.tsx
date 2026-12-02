import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Award,
  BookOpen,
  Compass as CompassIcon,
  DoorOpen,
  MapPin,
  Pause,
  RotateCcw,
  RotateCw,
  ScrollText,
  Volume2,
  VolumeX,
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronUp,
  Hand,
  ZoomIn,
  ZoomOut,
  Crosshair,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  LocateFixed,
  Moon,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import { NPC_LIST } from '../../data/characters';
import { QUESTS } from '../../data/quests';
import {
  calculateLevelFromXp,
  computeCompassDirection,
  getDistrictDisplayName,
} from '../../shared/rules';
import { MAP_HEIGHT, MAP_WIDTH } from '../../shared/worldMapData';
import { EventManager } from '../../systems/EventManager';
import type { DistrictId, PlayerSaveData, QuestDef } from '../../types/game';
import { VirtualJoystick } from './VirtualJoystick';

interface GameHUDProps {
  save: PlayerSaveData;
  playerTile: { x: number; y: number };
  currentDistrict: DistrictId;
  currentInterior: { buildingId: string | null; buildingName: string | null };
  nearbyTarget: {
    type: 'npc' | 'relic' | 'enter_building' | 'exit_building' | null;
    id: string | null;
    label: string | null;
  };
  onOpenJournal: () => void;
  onOpenEncyclopedia: () => void;
  onOpenAchievements: () => void;
  onOpenPause: () => void;
  onToggleMute: () => void;
  onOpenActivity: (activityId: string) => void;
  onOpenQuiz: (chapter: number) => void;
}

/** Pan button that keeps shifting the camera while pressed (touch friendly). */
function HoldPanButton({
  label,
  right,
  forward,
  children,
}: {
  label: string;
  right: number;
  forward: number;
  children: ReactNode;
}) {
  const timer = useRef<number | null>(null);
  const stop = () => {
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
  };
  const step = () =>
    EventManager.emit('world:cameraAdjust', { panRight: right * 0.7, panForward: forward * 0.7 });
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        step();
        stop();
        timer.current = window.setInterval(step, 70);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      className="w-7 h-7 rounded bg-[#182235] hover:bg-[#24324D] active:bg-[#2F4268] border border-white/10 flex items-center justify-center text-[#FAF6EE] transition-colors touch-none select-none"
    >
      {children}
    </button>
  );
}

export function GameHUD({
  save,
  playerTile,
  currentDistrict,
  currentInterior,
  nearbyTarget,
  onOpenJournal,
  onOpenEncyclopedia,
  onOpenAchievements,
  onOpenPause,
  onToggleMute,
  onOpenActivity,
  onOpenQuiz,
}: GameHUDProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight < 540 : false
  );
  const [isTouchViewport, setIsTouchViewport] = useState(false);
  const [cameraPanned, setCameraPanned] = useState(false);
  const [timeInfo, setTimeInfo] = useState<{ clock: string; period: string; night: number } | null>(
    null
  );

  useEffect(() => {
    const offCam = EventManager.on('world:cameraState', ({ panned }) => setCameraPanned(panned));
    const offTime = EventManager.on('world:timeOfDay', (info) => setTimeInfo(info));
    return () => {
      offCam();
      offTime();
    };
  }, []);

  useEffect(() => {
    const checkViewport = () => {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      setIsTouchViewport(coarse || window.innerWidth < 900);
      if (window.innerHeight < 540) {
        setSidebarCollapsed(true);
      }
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  const levelInfo = calculateLevelFromXp(save.xp);

  const activeQuest: QuestDef | undefined =
    QUESTS.find((q) => q.type === 'main' && save.questStatuses[q.id] === 'active') ??
    QUESTS.find((q) => save.questStatuses[q.id] === 'active') ??
    QUESTS.find((q) => q.type === 'main' && save.questStatuses[q.id] === 'available');

  const nextObjective = activeQuest?.objectives.find(
    (obj) => !save.completedObjectiveIds.includes(obj.id)
  );

  const compass = nextObjective
    ? computeCompassDirection(
        playerTile.x,
        playerTile.y,
        nextObjective.targetX,
        nextObjective.targetY
      )
    : null;

  const showTouchControls =
    save.settings.showTouchControls === 'always' ||
    (save.settings.showTouchControls === 'auto' && isTouchViewport);

  const isDoorPrompt =
    nearbyTarget?.type === 'enter_building' || nearbyTarget?.type === 'exit_building';

  return (
    <div
      data-testid="game-hud"
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-4"
    >
      {/* TOP BAR CLUSTERS */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Character Progression & Location */}
        <div className="pointer-events-auto flex flex-col gap-2 max-w-[174px] sm:max-w-xs">
          <div className="rounded-lg bg-[#0B101B]/90 border border-[#D4A853]/40 px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-lg">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold text-[#FAF6EE]">
                    {save.playerName}
                  </span>
                  <span className="text-[11px] text-[#D4A853] font-mono-num">
                    Lv.{levelInfo.level}
                  </span>
                </div>
                <p className="text-[11px] text-[#94A3B8]">{levelInfo.rankTitle}</p>
              </div>

              <div className="text-right">
                <div className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
                  Koin Ilmu
                </div>
                <div
                  data-testid="hud-coins"
                  className="font-mono-num text-sm font-bold text-[#FBBF24]"
                >
                  {Math.round(save.coins)}
                </div>
              </div>
            </div>

            {/* XP Progress Bar */}
            <div className="mt-2">
              <div className="flex items-center justify-between text-[10px] text-[#CBD5E1] font-mono-num mb-1">
                <span>XP {Math.round(save.xp)}</span>
                <span>
                  {levelInfo.currentLevelXp}/{levelInfo.nextLevelXp}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#1E293B] overflow-hidden">
                <div
                  className="h-full bg-[#D4A853] transition-all duration-300"
                  style={{ width: `${Math.round(levelInfo.progressRatio * 100)}%` }}
                />
              </div>
            </div>

            <div className="mt-2 pt-1.5 border-t border-white/10 flex items-center gap-1.5 text-xs text-[#5EEAD4]">
              {currentInterior.buildingId ? (
                <DoorOpen className="w-3.5 h-3.5 shrink-0 text-[#FBBF24]" />
              ) : (
                <MapPin className="w-3.5 h-3.5 shrink-0" />
              )}
              <span data-testid="hud-district" className="truncate font-medium">
                {currentInterior.buildingName
                  ? `Di Dalam: ${currentInterior.buildingName}`
                  : getDistrictDisplayName(currentDistrict)}
              </span>
            </div>
          </div>

          {/* Collapsible Quest Sidebar */}
          {activeQuest && (
            <div className="rounded-lg bg-[#0B101B]/90 border border-[#D4A853]/35 px-3.5 py-2.5 shadow-lg">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setSidebarCollapsed((v) => !v);
                }}
                className="w-full flex items-center justify-between gap-2 text-left"
              >
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-[#D4A853]">
                    Misi Bab {activeQuest.chapter}
                  </div>
                  <div className="text-xs font-semibold text-[#FAF6EE] truncate">
                    {activeQuest.title}
                  </div>
                </div>
                {sidebarCollapsed ? (
                  <ChevronDown className="w-4 h-4 text-[#D4A853] shrink-0" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-[#D4A853] shrink-0" />
                )}
              </button>

              {!sidebarCollapsed && (
                <div className="mt-2 pt-2 border-t border-white/10 space-y-1.5">
                  {activeQuest.objectives.map((obj) => {
                    const done = save.completedObjectiveIds.includes(obj.id);
                    return (
                      <div
                        key={obj.id}
                        className={`flex items-start gap-2 text-[11px] leading-snug ${
                          done ? 'text-[#94A3B8] line-through' : 'text-[#E2E8F0]'
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#14B8A6] shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="w-3.5 h-3.5 text-[#D4A853] shrink-0 mt-0.5" />
                        )}
                        <span>{obj.description}</span>
                      </div>
                    );
                  })}

                  {nextObjective && nextObjective.targetType === 'activity' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onOpenActivity(nextObjective.targetId);
                      }}
                      className="mt-2 w-full py-1.5 px-2.5 rounded bg-[#14B8A6]/20 border border-[#14B8A6]/60 hover:bg-[#14B8A6]/30 text-[11px] font-semibold text-[#5EEAD4] transition-colors"
                    >
                      Buka Tantangan Interaktif
                    </button>
                  )}
                  {nextObjective && nextObjective.targetType === 'quiz' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onOpenQuiz(activeQuest.chapter);
                      }}
                      className="mt-2 w-full py-1.5 px-2.5 rounded bg-[#D4A853]/20 border border-[#D4A853]/60 hover:bg-[#D4A853]/30 text-[11px] font-semibold text-[#FDE68A] transition-colors"
                    >
                      Buka Evaluasi Chapter {activeQuest.chapter}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Right: Utility Icons, Minimap & Camera Controls */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          {timeInfo && (
            <div
              data-testid="hud-time-of-day"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B101B]/90 border border-[#D4A853]/35 px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-[#F5EFE6]"
              title="Waktu di Baghdad"
            >
              {timeInfo.night > 0.6 ? (
                <Moon className="w-3.5 h-3.5 text-[#A5B4FC]" />
              ) : timeInfo.period === 'Subuh' || timeInfo.period === 'Pagi' ? (
                <Sunrise className="w-3.5 h-3.5 text-[#FDBA74]" />
              ) : timeInfo.period === 'Senja' || timeInfo.period === 'Sore' ? (
                <Sunset className="w-3.5 h-3.5 text-[#FB923C]" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-[#FBBF24]" />
              )}
              <span>{timeInfo.clock}</span>
              <span className="text-[#94A3B8] font-normal">{timeInfo.period}</span>
            </div>
          )}

          {/* Square Utility Icons Row */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              aria-label="Buka Jurnal Misi"
              title="Jurnal Misi"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenJournal();
              }}
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-[#0B101B]/90 border border-[#D4A853]/40 hover:border-[#D4A853] flex items-center justify-center text-[#F5EFE6] transition-colors"
            >
              <ScrollText className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#D4A853]" />
            </button>
            <button
              type="button"
              aria-label="Buka Ensiklopedia"
              title="Ensiklopedia Sejarah"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenEncyclopedia();
              }}
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-[#0B101B]/90 border border-[#D4A853]/40 hover:border-[#D4A853] flex items-center justify-center text-[#F5EFE6] transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#14B8A6]" />
            </button>
            <button
              type="button"
              aria-label="Buka Pencapaian dan Lencana"
              title="Lencana & Progres"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenAchievements();
              }}
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-[#0B101B]/90 border border-[#D4A853]/40 hover:border-[#D4A853] flex items-center justify-center text-[#F5EFE6] transition-colors"
            >
              <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FBBF24]" />
            </button>
            <button
              type="button"
              aria-label={save.settings.muted ? 'Nyalakan Suara' : 'Bisukan Suara'}
              title={save.settings.muted ? 'Nyalakan Suara' : 'Bisukan Suara'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-[#0B101B]/90 border border-[#D4A853]/40 hover:border-[#D4A853] flex items-center justify-center text-[#F5EFE6] transition-colors"
            >
              {save.settings.muted ? (
                <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#94A3B8]" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#D4A853]" />
              )}
            </button>
            <button
              type="button"
              aria-label="Menu Jeda"
              title="Jeda [ESC]"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPause();
              }}
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-[#0B101B]/90 border border-[#D4A853]/40 hover:border-[#D4A853] flex items-center justify-center text-[#F5EFE6] transition-colors"
            >
              <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F5EFE6]" />
            </button>
          </div>

          {/* Minimap & Compass (Desktop/Tablet) */}
          <div className="hidden sm:flex flex-col gap-1.5 rounded-lg bg-[#0B101B]/90 border border-[#D4A853]/35 p-2 shadow-lg">
            <div className="relative w-36 h-24 rounded bg-[#182235] border border-white/10 overflow-hidden">
              <div
                title="Istana Khalifah"
                className="absolute bg-[#14B8A6]/30 border border-[#14B8A6]/50"
                style={{ left: '31%', top: '6%', width: '38%', height: '24%' }}
              />
              <div
                title="Baitul Hikmah"
                className="absolute bg-[#D4A853]/25 border border-[#D4A853]/50"
                style={{ left: '70%', top: '22%', width: '25%', height: '42%' }}
              />
              <div
                title="Pasar Baghdad"
                className="absolute bg-[#F59E0B]/25 border border-[#F59E0B]/50"
                style={{ left: '6%', top: '28%', width: '22%', height: '38%' }}
              />
              <div
                title="Pusat Pendidikan"
                className="absolute bg-[#6366F1]/25 border border-[#6366F1]/50"
                style={{ left: '62%', top: '67%', width: '30%', height: '25%' }}
              />
              {NPC_LIST.map((npc) => (
                <div
                  key={npc.id}
                  className="absolute w-1.5 h-1.5 rounded-full bg-[#FBBF24] -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${(npc.x / MAP_WIDTH) * 100}%`,
                    top: `${(npc.y / MAP_HEIGHT) * 100}%`,
                  }}
                />
              ))}
              {nextObjective && (
                <div
                  className="absolute w-2.5 h-2.5 rounded-full border-2 border-[#14B8A6] bg-[#5EEAD4]/40 -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${(nextObjective.targetX / MAP_WIDTH) * 100}%`,
                    top: `${(nextObjective.targetY / MAP_HEIGHT) * 100}%`,
                  }}
                />
              )}
              <div
                className="absolute w-2.5 h-2.5 rounded-full bg-[#FFFFFF] border border-[#0B101B] -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${(playerTile.x / MAP_WIDTH) * 100}%`,
                  top: `${(playerTile.y / MAP_HEIGHT) * 100}%`,
                }}
              />
            </div>

            {compass && (
              <div className="flex items-center justify-between text-[11px] text-[#CBD5E1] px-0.5">
                <span className="inline-flex items-center gap-1">
                  <CompassIcon className="w-3.5 h-3.5 text-[#D4A853]" />
                  <span>{compass.cardinal}</span>
                </span>
                <span className="font-mono-num text-[#FBBF24]">
                  {compass.distanceTiles} petak
                </span>
              </div>
            )}
          </div>

          {/* Camera Orbit & Zoom Strip */}
          <div
            data-testid="hud-camera-controls"
            className="flex flex-col items-end gap-1 rounded-lg bg-[#0B101B]/90 border border-[#D4A853]/35 px-2 py-1.5 shadow-lg"
          >
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Putar Kamera ke Kiri"
                title="Putar Kamera ke Kiri [Q]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  EventManager.emit('world:cameraAdjust', { yawDelta: 0.45 });
                }}
                className="w-7 h-7 rounded bg-[#182235] hover:bg-[#24324D] border border-white/10 flex items-center justify-center text-[#FAF6EE] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#D4A853]" />
              </button>
              <button
                type="button"
                aria-label="Putar Kamera ke Kanan"
                title="Putar Kamera ke Kanan [R]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  EventManager.emit('world:cameraAdjust', { yawDelta: -0.45 });
                }}
                className="w-7 h-7 rounded bg-[#182235] hover:bg-[#24324D] border border-white/10 flex items-center justify-center text-[#FAF6EE] transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5 text-[#D4A853]" />
              </button>
              <button
                type="button"
                aria-label="Perdekat Kamera"
                title="Perdekat Kamera (Zoom In)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  EventManager.emit('world:cameraAdjust', { zoomDelta: -1.6 });
                }}
                className="w-7 h-7 rounded bg-[#182235] hover:bg-[#24324D] border border-white/10 flex items-center justify-center text-[#FAF6EE] transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5 text-[#5EEAD4]" />
              </button>
              <button
                type="button"
                aria-label="Jauhkan Kamera"
                title="Jauhkan Kamera (Zoom Out)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  EventManager.emit('world:cameraAdjust', { zoomDelta: 1.6 });
                }}
                className="w-7 h-7 rounded bg-[#182235] hover:bg-[#24324D] border border-white/10 flex items-center justify-center text-[#FAF6EE] transition-colors"
              >
                <ZoomOut className="w-3.5 h-3.5 text-[#5EEAD4]" />
              </button>
              <button
                type="button"
                aria-label="Reset Sudut Kamera"
                title="Reset Sudut Kamera"
                onClick={(e) => {
                  e.currentTarget.blur();
                  EventManager.emit('world:cameraAdjust', { reset: true });
                }}
                className="w-7 h-7 rounded bg-[#182235] hover:bg-[#24324D] border border-white/10 flex items-center justify-center text-[#FAF6EE] transition-colors"
              >
                <Crosshair className="w-3.5 h-3.5 text-[#CBD5E1]" />
              </button>
            </div>
            <div className="flex items-center gap-1" data-testid="hud-camera-pan">
              <span className="text-[10px] text-[#94A3B8] mr-0.5">Geser</span>
              <HoldPanButton label="Geser Kamera ke Kiri [J]" right={-1} forward={0}>
                <ArrowLeft className="w-3.5 h-3.5 text-[#5EEAD4]" />
              </HoldPanButton>
              <HoldPanButton label="Geser Kamera ke Depan [I]" right={0} forward={1}>
                <ArrowUp className="w-3.5 h-3.5 text-[#5EEAD4]" />
              </HoldPanButton>
              <HoldPanButton label="Geser Kamera ke Belakang [K]" right={0} forward={-1}>
                <ArrowDown className="w-3.5 h-3.5 text-[#5EEAD4]" />
              </HoldPanButton>
              <HoldPanButton label="Geser Kamera ke Kanan [L]" right={1} forward={0}>
                <ArrowRight className="w-3.5 h-3.5 text-[#5EEAD4]" />
              </HoldPanButton>
              <button
                type="button"
                aria-label="Pusatkan Kamera ke Karakter"
                title="Pusatkan Kamera ke Karakter [C]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  EventManager.emit('world:cameraAdjust', { resetPan: true });
                }}
                className={`w-7 h-7 rounded border flex items-center justify-center transition-colors ${
                  cameraPanned
                    ? 'bg-[#D4A853] border-[#F2D58A] text-[#0B101B] animate-pulse'
                    : 'bg-[#182235] hover:bg-[#24324D] border-white/10 text-[#CBD5E1]'
                }`}
              >
                <LocateFixed className="w-3.5 h-3.5" />
              </button>
            </div>
            <span className="hidden sm:block text-[10px] text-[#94A3B8] text-right leading-snug">
              Seret: Putar · Klik kanan / Shift+seret / 2 jari: Geser
              <br />
              Scroll: Zoom · Q/R putar · I/J/K/L geser · C pusat · Shift lari
            </span>
          </div>
        </div>
      </div>

      {/* BOTTOM CLUSTERS (Mobile Virtual Joystick + Interact / Exit Action Button) */}
      <div className="flex items-end justify-between gap-4">
        <div>{showTouchControls && <VirtualJoystick />}</div>

        <div className="pointer-events-auto flex items-center gap-3">
          {nearbyTarget?.id && (
            <button
              type="button"
              data-testid="hud-interact-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                EventManager.emit('world:interact');
              }}
              className={`inline-flex items-center gap-2 px-4 py-3 rounded-xl font-bold text-sm shadow-xl transition-transform active:scale-95 ${
                isDoorPrompt
                  ? 'bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#042F2E]'
                  : 'bg-[#D4A853] hover:bg-[#E5BA66] text-[#0B101B]'
              }`}
            >
              {isDoorPrompt ? (
                <DoorOpen className="w-4 h-4 shrink-0" />
              ) : (
                <Hand className="w-4 h-4 shrink-0" />
              )}
              <span>{nearbyTarget.label}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
