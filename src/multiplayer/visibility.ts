/**
 * Who may see whom. Core of "solo instance visual, global telemetry":
 *  - the server always receives everyone's telemetry (teacher dashboard sees all),
 *  - students are only sent peers that share a *social* space (LOBBY or EXAM).
 *    In BAGHDAD / CUTSCENE nobody else is rendered, so each student feels alone in their own world.
 */
import type { PlayerPublic, SpaceId } from './protocol';

export const SOCIAL_SPACES: ReadonlySet<SpaceId> = new Set<SpaceId>(['LOBBY', 'EXAM']);

export const isSocialSpace = (s: SpaceId): boolean => SOCIAL_SPACES.has(s);

export function visiblePeersForStudent(viewer: PlayerPublic, all: PlayerPublic[]): PlayerPublic[] {
  if (!isSocialSpace(viewer.space)) return [];
  return all.filter((p) => p.id !== viewer.id && p.connected && p.space === viewer.space);
}

/** The teacher sees every connected student (the client filters by the space it is currently viewing). */
export function visiblePeersForTeacher(all: PlayerPublic[]): PlayerPublic[] {
  return all.filter((p) => p.connected);
}
