/**
 * Procedural gait / idle poses for articulated character rigs. Shared by the local player
 * (PlayerController) and remote players (RemotePlayersManager) so both look identical.
 */
import type { ArticulatedCharacterRig } from '../models3d';

/** Advance the walk-cycle phase; `gaitRatio` = currentSpeed / baseSpeed (0..1.5). */
export function advanceWalkPhase(phase: number, dt: number, gaitRatio: number): number {
  return phase + dt * (4.5 + 7.2 * gaitRatio);
}

/** Multi-joint walking pose. `speedRatio` is 0..1, `gaitRatio` 0..1.5. */
export function applyWalkPose(
  rig: ArticulatedCharacterRig,
  walkPhase: number,
  speedRatio: number
): void {
  const sWave = Math.sin(walkPhase);
  const cWave = Math.cos(walkPhase);

  const thighAmp = 0.62 * speedRatio;
  rig.leftLegPivot.rotation.x = sWave * thighAmp;
  rig.rightLegPivot.rotation.x = -sWave * thighAmp;

  rig.leftShinPivot.rotation.x =
    (Math.max(0, -sWave) * 0.72 + Math.max(0, cWave) * 0.18) * speedRatio + 0.04;
  rig.rightShinPivot.rotation.x =
    (Math.max(0, sWave) * 0.72 + Math.max(0, -cWave) * 0.18) * speedRatio + 0.04;

  const armAmp = 0.48 * speedRatio;
  rig.leftArmPivot.rotation.x = -sWave * armAmp;
  rig.rightArmPivot.rotation.x = sWave * armAmp;
  rig.leftForearmPivot.rotation.x = -0.2 - Math.max(0, -sWave) * 0.36 * speedRatio;
  rig.rightForearmPivot.rotation.x = -0.2 - Math.max(0, sWave) * 0.36 * speedRatio;

  rig.spinePivot.rotation.x = 0.08 * speedRatio;
  rig.spinePivot.rotation.y = sWave * 0.06 * speedRatio;
  rig.headPivot.rotation.y = -sWave * 0.03 * speedRatio;
  rig.bodyPivot.position.y = Math.abs(cWave) * 0.042 * speedRatio;
}

/** Ease every joint back to the standing pose and add a subtle breathing / look-around sway. */
export function settleToIdle(rig: ArticulatedCharacterRig, dt: number, idleClock: number): void {
  const settle = 1 - Math.exp(-10 * dt);
  rig.leftLegPivot.rotation.x *= 1 - settle;
  rig.rightLegPivot.rotation.x *= 1 - settle;
  rig.leftShinPivot.rotation.x += (0.04 - rig.leftShinPivot.rotation.x) * settle;
  rig.rightShinPivot.rotation.x += (0.04 - rig.rightShinPivot.rotation.x) * settle;
  rig.leftArmPivot.rotation.x *= 1 - settle;
  rig.rightArmPivot.rotation.x *= 1 - settle;
  rig.leftForearmPivot.rotation.x += (-0.16 - rig.leftForearmPivot.rotation.x) * settle;
  rig.rightForearmPivot.rotation.x += (-0.16 - rig.rightForearmPivot.rotation.x) * settle;
  rig.bodyPivot.position.y *= 1 - settle;

  rig.spinePivot.rotation.y *= 1 - settle;
  rig.spinePivot.rotation.x = Math.sin(idleClock * 2.0) * 0.024;
  rig.headPivot.rotation.y = Math.sin(idleClock * 0.9) * 0.06;
}
