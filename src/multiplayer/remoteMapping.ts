/** Pure mappings between the wire protocol and the 3D RemotePlayersManager. */
import type { RemotePlayerState, RemotePlayerStatus } from '../game3d/core/RemotePlayersManager';
import { avatarToGender, type Activity, type PlayerPublic, type SpaceId } from './protocol';

export const activityToStatus = (a: Activity, connected = true): RemotePlayerStatus => {
  if (!connected) return 'disconnected';
  switch (a) {
    case 'DIALOGUE': return 'in_dialogue';
    case 'EXAM': return 'in_exam';
    case 'QUEST_DONE':
    case 'FINISHED': return 'finished';
    default: return 'online';
  }
};

export function toRemoteState(p: PlayerPublic, serverT?: number): RemotePlayerState {
  return {
    id: p.id, name: p.name, gender: avatarToGender(p.avatar),
    x: p.pose.x, y: p.pose.y, z: p.pose.z, yaw: p.pose.yaw,
    status: activityToStatus(p.activity, p.connected),
    interiorId: p.pose.interiorId, t: serverT,
  };
}

/** Which interior id (if any) the engine uses for a space. Mirrors GameEngine's LOBBY/EXAM rooms. */
export const SPACE_ROOM: Record<SpaceId, string | null> = {
  LOBBY: 'madrasah_main', CUTSCENE: null, BAGHDAD: null, EXAM: 'baitul_hikmah_hall',
};

/**
 * Students: peers arrive already filtered by the server and are all in my space.
 * Teacher: the server sends everyone; keep only those in the space being viewed
 * (cutscene-space players have no meaningful pose).
 */
export function selectRenderable(players: PlayerPublic[], viewSpace: SpaceId | null): PlayerPublic[] {
  if (!viewSpace) return players.filter((p) => p.space !== 'CUTSCENE');
  return players.filter((p) => p.space === viewSpace);
}

/**
 * Teacher looking at the city: a student who is inside a building has interior-local coordinates, so
 * they are shown standing at that building's door instead (otherwise they would vanish from the overview).
 */
export function placeAtDoorWhenIndoors(
  p: PlayerPublic,
  doorOf: (buildingId: string) => { x: number; z: number } | null
): PlayerPublic {
  const id = p.pose.interiorId;
  if (p.space !== 'BAGHDAD' || !id) return p;
  const door = doorOf(id);
  if (!door) return p;
  return { ...p, pose: { ...p.pose, x: door.x, z: door.z, y: 0, interiorId: null } };
}
