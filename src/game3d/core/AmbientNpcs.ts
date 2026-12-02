import { createNpcScholar3D } from '../models3d';
import type { AmbientNpcSpec3D } from '../ambientNpcs3d';
import { wrapAngle } from './math';
import type { AmbientNpcRecord } from './types';

export function createAmbientNpcRecord(spec: AmbientNpcSpec3D): AmbientNpcRecord {
  const rig = createNpcScholar3D({
    id: 'al_yaqubi',
    name: spec.profile.name,
    role: spec.profile.role,
    era: 'Era Abbasiyah',
    district: spec.district,
    x: 0,
    y: 0,
    primaryColor: spec.profile.primaryColor,
    accentColor: spec.profile.accentColor,
    turbanColor: spec.profile.turbanColor,
    skinTone: spec.profile.skinTone,
    hasBeard: spec.profile.hasBeard,
    isFemale: spec.profile.isFemale,
    defaultDialogueId: 'intro_baghdad',
    greetingHint: '',
  });
  if (rig.markerMesh) {
    rig.markerMesh.visible = false;
  }

  const startWp = spec.waypoints[0] ?? { x: 0, z: 0 };
  const nextWp = spec.waypoints[1] ?? startWp;
  const initYaw =
    Math.hypot(nextWp.x - startWp.x, nextWp.z - startWp.z) > 0.05
      ? Math.atan2(nextWp.x - startWp.x, nextWp.z - startWp.z)
      : 0;

  rig.root.position.set(startWp.x, 0, startWp.z);
  rig.root.rotation.y = initYaw;

  return {
    spec,
    rig,
    x: startWp.x,
    z: startWp.z,
    yaw: initYaw,
    waypointIdx: spec.waypoints.length > 1 ? 1 : 0,
    pauseRemaining: (Math.abs(startWp.x) % 1.4) + 0.3,
    walkPhase: Math.abs(startWp.x + startWp.z) * 0.7,
  };
}

/** Patrol / idle simulation for a list of ambient NPCs. (Moved verbatim from ThreeGameCanvas.) */
export function updateAmbientNpcList(
  records: AmbientNpcRecord[],
  px: number,
  pz: number,
  dt: number,
  idleClock: number,
  pauseForDialogue: boolean
): void {
  for (const npc of records) {
    const distToPlayer = Math.hypot(px - npc.x, pz - npc.z);
    const waypoints = npc.spec.waypoints;
    const isStoppedNearPlayer = !pauseForDialogue && distToPlayer < 2.8;

    let moving = false;

    if (isStoppedNearPlayer) {
      // Politely turn toward player and idle
      const faceYaw = Math.atan2(px - npc.x, pz - npc.z);
      npc.yaw += wrapAngle(faceYaw - npc.yaw) * Math.min(1, dt * 8);
      npc.rig.root.rotation.y = npc.yaw;
    } else if (waypoints.length > 1) {
      if (npc.pauseRemaining > 0) {
        npc.pauseRemaining = Math.max(0, npc.pauseRemaining - dt);
      } else {
        const target = waypoints[npc.waypointIdx];
        const dx = target.x - npc.x;
        const dz = target.z - npc.z;
        const dist = Math.hypot(dx, dz);

        if (dist <= 0.14) {
          npc.waypointIdx = (npc.waypointIdx + 1) % waypoints.length;
          npc.pauseRemaining = npc.spec.idlePauseSec;
        } else {
          moving = true;
          const step = Math.min(dist, npc.spec.speed * dt);
          const ux = dx / dist;
          const uz = dz / dist;
          npc.x += ux * step;
          npc.z += uz * step;
          npc.rig.root.position.set(npc.x, 0, npc.z);

          const targetYaw = Math.atan2(ux, uz);
          npc.yaw += wrapAngle(targetYaw - npc.yaw) * (1 - Math.exp(-10 * dt));
          npc.rig.root.rotation.y = npc.yaw;
        }
      }
    }

    if (moving) {
      npc.walkPhase += dt * (4.2 + npc.spec.speed * 2.1);
      const sWave = Math.sin(npc.walkPhase);
      const cWave = Math.cos(npc.walkPhase);
      npc.rig.leftArmPivot.rotation.x = -sWave * 0.34;
      npc.rig.rightArmPivot.rotation.x = sWave * 0.34;
      npc.rig.leftForearmPivot.rotation.x = -0.22 - Math.max(0, -sWave) * 0.22;
      npc.rig.rightForearmPivot.rotation.x = -0.22 - Math.max(0, sWave) * 0.22;
      npc.rig.spinePivot.rotation.x = 0.04;
      npc.rig.spinePivot.rotation.y = sWave * 0.045;
      npc.rig.bodyPivot.position.y = Math.abs(cWave) * 0.028;
      npc.rig.bodyPivot.rotation.z = sWave * 0.025;
      npc.rig.headPivot.rotation.y = -sWave * 0.02;
    } else {
      const settle = 1 - Math.exp(-9 * dt);
      npc.rig.leftArmPivot.rotation.x *= 1 - settle;
      npc.rig.rightArmPivot.rotation.x *= 1 - settle;
      npc.rig.leftForearmPivot.rotation.x += (-0.2 - npc.rig.leftForearmPivot.rotation.x) * settle;
      npc.rig.rightForearmPivot.rotation.x += (-0.2 - npc.rig.rightForearmPivot.rotation.x) * settle;
      npc.rig.bodyPivot.position.y *= 1 - settle;
      npc.rig.bodyPivot.rotation.z *= 1 - settle;
      npc.rig.spinePivot.rotation.y *= 1 - settle;
      npc.rig.spinePivot.rotation.x = Math.sin(idleClock * 1.9 + npc.x) * 0.022;
      npc.rig.headPivot.rotation.y = Math.sin(idleClock * 0.8 + npc.z) * 0.07;
    }
  }
}
