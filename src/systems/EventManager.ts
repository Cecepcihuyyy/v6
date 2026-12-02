import type { CharacterId, DistrictId } from '../types/game';

export type GameEventMap = {
  'world:playerMoved': { tileX: number; tileY: number; district: DistrictId };
  'world:nearbyTarget': {
    type: 'npc' | 'relic' | 'enter_building' | 'exit_building' | null;
    id: string | null;
    label: string | null;
  };
  'world:interiorChanged': {
    buildingId: string | null;
    buildingName: string | null;
  };
  'world:cameraAdjust': {
    yawDelta?: number;
    zoomDelta?: number;
    /** Shift the view (pergeseran kamera) in meters relative to the screen. */
    panRight?: number;
    panForward?: number;
    /** Recenter the view on the player (keeps rotation / zoom). */
    resetPan?: boolean;
    /** Reset rotation, zoom and pan. */
    reset?: boolean;
  };
  'world:cameraState': { panned: boolean };
  'world:timeOfDay': { clock: string; period: string; night: number };
  'world:interact': void;
  'world:teleportDistrict': { district: DistrictId };
  'world:setInputFrozen': { frozen: boolean };
  'world:setVirtualJoystick': { vx: number; vy: number };
  'quest:completeObjective': { objectiveId: string };
  'quest:activate': { questId: string };
  'reward:grant': {
    xp?: number;
    coins?: number;
    unlockEncyclopediaId?: string;
    reason?: string;
  };
  'ui:openActivity': { activityId: string };
  'ui:openQuiz': { chapter: number };
  'dialogue:started': { sceneId: string };
  'dialogue:ended': { sceneId: string | null };
  'npc:talked': { npcId: CharacterId };
  'cutscene:finished': void;
  'cutscene:skip': void;
};

type Listener<T> = (payload: T) => void;

class EventBus {
  private listeners = new Map<keyof GameEventMap, Set<Listener<unknown>>>();

  public on<K extends keyof GameEventMap>(
    event: K,
    cb: Listener<GameEventMap[K]>
  ): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(cb as Listener<unknown>);
    return () => {
      set?.delete(cb as Listener<unknown>);
    };
  }

  public emit<K extends keyof GameEventMap>(
    event: K,
    ...args: GameEventMap[K] extends void ? [] : [GameEventMap[K]]
  ): void {
    const set = this.listeners.get(event);
    if (!set) return;
    const payload = args[0] as GameEventMap[K];
    set.forEach((cb) => {
      (cb as Listener<GameEventMap[K]>)(payload);
    });
  }
}

export const EventManager = new EventBus();
