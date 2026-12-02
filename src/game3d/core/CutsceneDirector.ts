/**
 * CutsceneDirector: the opening cinematic (classroom -> time freezes -> portal -> aerial arrival
 * over Baghdad). Owns the classroom scene, effects and timeline state, drives the camera while it
 * runs and publishes the caption / letterbox overlay state to React.
 */
import * as THREE from 'three';
import { EventManager } from '../../systems/EventManager';
import type { CutsceneUiState } from '../CutsceneOverlay';
import { createArrivalBeam, createClassroomFx } from '../cutsceneFx3d';
import {
  CLASSROOM_END,
  CUTSCENE_BEATS,
  CUTSCENE_DURATION,
  getArrivalShot,
  getBeatIndexAt,
  getClassroomShot,
  getNextBeatStart,
  getOverlay,
  getPhase,
  getVisibleChars,
  resolveText,
  smoothstep,
  type CutscenePhase,
} from '../cutsceneTimeline';
import { createClassroomSceneGroup } from '../models3d';
import type { PlayerAvatarGender } from '../../types/game';
import type { PlayerController } from './PlayerController';
import type { SceneManager } from './SceneManager';
import type { FrameInfo, LiveRef } from './types';
import type { WorldManager } from './WorldManager';

export function initialCutsceneUi(playerName = ''): CutsceneUiState {
  const beat = CUTSCENE_BEATS[0];
  return {
    speaker: resolveText(beat.speaker, playerName),
    chapterTag: beat.chapterTag ?? '',
    visibleText: '',
    fullText: resolveText(beat.text, playerName),
    black: 1,
    flash: 0,
    letterbox: 0,
    titleCard: 0,
    progress: 0,
    isLastBeat: false,
  };
}

export class CutsceneDirector {
  private classroomScene: ReturnType<typeof createClassroomSceneGroup>;
  private readonly classroomFx = createClassroomFx();
  private readonly arrivalBeam = createArrivalBeam();
  private readonly dimColor = new THREE.Color(0x3a2a1c);

  private builtGender: PlayerAvatarGender;
  private elapsed = 0;
  private running = false;
  private phase: CutscenePhase = 'classroom';
  private completed: boolean;
  private lastUiKey = '';

  constructor(
    private readonly sm: SceneManager,
    private readonly world: WorldManager,
    private readonly player: PlayerController,
    private readonly live: LiveRef,
    private readonly onUi: (ui: CutsceneUiState) => void
  ) {
    const active = live.current.cutsceneActive;
    this.completed = !active;
    this.builtGender = live.current.playerGender;

    this.classroomScene = createClassroomSceneGroup(this.builtGender, sm.textures);
    this.classroomScene.group.visible = active;
    sm.scene.add(this.classroomScene.group);

    // Opening-cutscene effects (light shafts, dust, artifact halo, portal spiral) + arrival light column.
    this.classroomFx.group.visible = active;
    sm.scene.add(this.classroomFx.group);
    world.group.add(this.arrivalBeam.group);
  }

  /** True once the cutscene has ended; the engine then holds the gameplay pose until React catches up. */
  get isCompleted(): boolean {
    return this.completed;
  }

  /** Rebuild the classroom student when the player picked another character. */
  syncGender(): void {
    const gender = this.live.current.playerGender;
    if (gender === this.builtGender) return;
    this.builtGender = gender;
    this.sm.scene.remove(this.classroomScene.group);
    this.classroomScene = createClassroomSceneGroup(gender, this.sm.textures);
    this.classroomScene.group.visible = this.live.current.cutsceneActive;
    this.sm.scene.add(this.classroomScene.group);
  }

  hideClassroom(): void {
    this.classroomScene.group.visible = false;
  }

  /** Called while `cutsceneActive` is false: re-arm so the cutscene can be replayed later. */
  rearm(): void {
    this.completed = false;
    this.running = false;
  }

  // ---------------------------------------------------------------------------------------
  // Transitions
  // ---------------------------------------------------------------------------------------

  private begin(): void {
    this.running = true;
    this.elapsed = 0;
    this.phase = 'classroom';
    this.completed = false;
    this.lastUiKey = '';
    this.classroomScene.group.visible = true;
    this.classroomFx.group.visible = true;
    this.world.setOutdoorVisible(false);
    this.world.setInteriorStageVisible(false);
    this.sm.setMode('classroom');
  }

  private enterArrivalPhase(): void {
    this.phase = 'arrival';
    this.classroomScene.group.visible = false;
    this.classroomFx.group.visible = false;
    this.world.setOutdoorVisible(true);
    this.sm.resetTimeOfDay();
    this.player.prepareForArrival();
    const p = this.player.position;
    this.arrivalBeam.group.position.set(p.x, 0, p.z);
    this.sm.setMode('arrival');
  }

  /** Skip / end of timeline: hand control to gameplay. */
  readonly finish = (): void => {
    if (this.completed) return;
    this.completed = true;
    this.running = false;
    this.classroomScene.group.visible = false;
    this.classroomFx.group.visible = false;
    this.world.setOutdoorVisible(true);
    this.arrivalBeam.group.visible = false;
    this.classroomScene.studentRig.root.position.y = 0;
    this.sm.resetTimeOfDay();
    this.sm.setMode('baghdad');
    this.player.snapCameraToGameplay();
    this.sm.emitTimeOfDay(true);
    this.live.current.onCutsceneFinished();
    EventManager.emit('cutscene:finished');
  };

  /** Space / Enter / "Lanjut": jump to the next caption, or start the game on the last one. */
  readonly next = (): void => {
    if (this.completed) return;
    const nxt = getNextBeatStart(this.elapsed);
    if (nxt === null) this.finish();
    else this.elapsed = nxt + 0.01;
  };

  handleKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.finish();
    } else if (e.key === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      this.next();
    }
  }

  // ---------------------------------------------------------------------------------------
  // Frame update
  // ---------------------------------------------------------------------------------------

  update(f: FrameInfo): void {
    if (this.completed) return;
    if (!this.running) this.begin();

    const { dt, rawDt, nowMs, idleClock } = f;
    this.elapsed += Math.min(rawDt, 0.25);
    const ct = Math.min(this.elapsed, CUTSCENE_DURATION);
    const phase = getPhase(ct);
    if (phase === 'arrival' && this.phase === 'classroom') this.enterArrivalPhase();

    if (phase === 'classroom') this.updateClassroom(ct, dt);
    else this.updateArrival(ct, dt, nowMs, idleClock);

    this.publishOverlay(ct);
  }

  private updateClassroom(ct: number, dt: number): void {
    const cs = this.classroomScene;
    const camera = this.sm.camera;
    const tt = Math.min(ct, 14.2); // pose time: everything freezes when time stops

    // Artifact: warms up, then rises and spins faster
    const wake = smoothstep(9, 14.5, ct);
    const rise = smoothstep(14.2, 16.8, ct);
    cs.artifactGroup.position.y = 0.95 + Math.sin(ct * 3.5) * 0.06 * (0.4 + wake) + rise * 0.6;
    cs.artifactGroup.rotation.y += dt * (0.9 + wake * 1.8 + rise * 3);

    // Teacher: writes on the board, turns to the class, gestures, then freezes.
    const tr = cs.teacherRig;
    const writing = 1 - smoothstep(4.0, 4.8, ct);
    const gesture = smoothstep(5.2, 6.0, ct) * (1 - smoothstep(9.0, 10.0, ct));
    const rest = Math.max(0, 1 - writing - gesture);
    const turnK = smoothstep(4.3, 5.8, ct);
    tr.root.rotation.y = Math.PI + (0.6 - Math.PI) * turnK;
    tr.rightArmPivot.rotation.x =
      writing * (-1.75 + Math.sin(tt * 5) * 0.1) +
      gesture * (-0.9 + Math.sin(tt * 2.6) * 0.2) +
      rest * -0.08;
    tr.rightForearmPivot.rotation.x =
      writing * (-0.5 + Math.sin(tt * 5 + 1) * 0.15) + gesture * -0.5 + rest * -0.2;
    tr.leftArmPivot.rotation.x = -0.1;
    tr.spinePivot.rotation.x = Math.sin(tt * 1.9) * 0.02;
    tr.headPivot.rotation.y = Math.sin(tt * 0.9) * 0.06;

    // Student: idle -> notices artifact -> awe -> reaches into the portal.
    const sr = cs.studentRig;
    const notice = smoothstep(9.4, 10.6, ct);
    const awe = smoothstep(14.2, 15.4, ct);
    const portalP = smoothstep(18.6, 22.0, ct);
    sr.spinePivot.rotation.x =
      Math.sin(ct * 2.1) * 0.025 + notice * 0.1 * (1 - awe) - 0.06 * portalP;
    sr.headPivot.rotation.x = notice * 0.28 * (1 - awe) - awe * 0.14;
    sr.headPivot.rotation.y = Math.sin(ct * 1.1) * 0.08 * (1 - notice);
    const reach = notice * (1 - awe);
    const armsUp = Math.max(awe * 0.5, portalP * 1.05);
    sr.rightArmPivot.rotation.x = -0.55 * reach - armsUp;
    sr.leftArmPivot.rotation.x = -armsUp;
    sr.rightForearmPivot.rotation.x = -0.35 - 0.35 * reach - 0.3 * portalP;
    sr.leftForearmPivot.rotation.x = -0.35 - 0.3 * portalP;
    sr.root.position.y = smoothstep(19.4, 22.4, ct) * 0.5;

    // Portal
    if (ct >= 18.3) {
      const pk = smoothstep(18.3, 20.6, ct);
      cs.portalGroup.visible = true;
      cs.portalOuterRing.rotation.z += dt * (2 + 2 * pk);
      cs.portalInnerRing.rotation.z -= dt * (3 + 2 * pk);
      cs.portalInnerRing.position.y = 0.4 + Math.sin(ct * 4) * 0.35;
      cs.portalCore.scale.setScalar(0.15 + pk * 1.15);
    } else {
      cs.portalGroup.visible = false;
    }

    this.classroomFx.update(ct, dt);

    // The room dims while the artifact awakens
    this.sm.setClassroomDimming(smoothstep(13, 16.5, ct), this.dimColor);

    const shot = getClassroomShot(ct);
    camera.position.set(shot.pos[0], shot.pos[1], shot.pos[2]);
    camera.lookAt(shot.look[0], shot.look[1], shot.look[2]);
    if (Math.abs(camera.fov - shot.fov) > 0.01) {
      camera.fov = shot.fov;
      camera.updateProjectionMatrix();
    }
  }

  /** Aerial fly-in over the Round City of Baghdad. */
  private updateArrival(ct: number, dt: number, nowMs: number, idleClock: number): void {
    const camera = this.sm.camera;
    const at = ct - CLASSROOM_END;
    const end = this.player.gameplayCameraPose();
    const shot = getArrivalShot(ct, end.pos, end.look);
    camera.position.set(shot.pos[0], shot.pos[1], shot.pos[2]);
    camera.lookAt(shot.look[0], shot.look[1], shot.look[2]);
    if (Math.abs(camera.fov - shot.fov) > 0.01) {
      camera.fov = shot.fov;
      camera.updateProjectionMatrix();
    }
    this.arrivalBeam.update(at);

    // Player settles in: looks around the city.
    const rig = this.player.rig;
    rig.headPivot.rotation.y = Math.sin(at * 0.9) * 0.35 * (1 - smoothstep(4.5, 7, at));
    rig.spinePivot.rotation.x = Math.sin(idleClock * 1.6) * 0.02;

    // Keep the city alive during the fly-in.
    const p = this.player.position;
    this.world.animateArrival(dt, nowMs, idleClock, p.x, p.z);
  }

  /** Cinematic overlay state (throttled React updates). */
  private publishOverlay(ct: number): void {
    const bi = getBeatIndexAt(ct);
    const beat = CUTSCENE_BEATS[bi];
    const nm = this.live.current.playerName;
    const full = resolveText(beat.text, nm);
    const chars = getVisibleChars(ct, full);
    const ov = getOverlay(ct);
    const progress = ct / CUTSCENE_DURATION;
    const key = [
      bi,
      chars,
      Math.round(ov.black * 40),
      Math.round(ov.flash * 40),
      Math.round(ov.letterbox * 40),
      Math.round(ov.titleCard * 40),
      Math.round(progress * 300),
    ].join('|');
    if (key !== this.lastUiKey) {
      this.lastUiKey = key;
      this.onUi({
        speaker: resolveText(beat.speaker, nm),
        chapterTag: beat.chapterTag ?? '',
        visibleText: full.slice(0, chars),
        fullText: full,
        black: ov.black,
        flash: ov.flash,
        letterbox: ov.letterbox,
        titleCard: ov.titleCard,
        progress,
        isLastBeat: bi === CUTSCENE_BEATS.length - 1,
      });
    }
    if (this.elapsed >= CUTSCENE_DURATION) this.finish();
  }

  dispose(): void {
    this.classroomFx.dispose();
    this.arrivalBeam.dispose();
  }
}
