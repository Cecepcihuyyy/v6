/**
 * WorldManager: builds and runs the Baghdad world.
 *  - outdoor group (environment, buildings, OBJ props, relics, quest NPCs, ambient citizens)
 *  - cached building interiors and enter / exit transitions
 *  - proximity prompts ([E] targets) and interaction handling
 *  - per-frame world animation (relic spin, NPC idle, patrols, portal pulses)
 */
import * as THREE from 'three';
import { NPC_LIST } from '../../data/characters';
import { DialogueManager } from '../../dialogue/DialogueManager';
import { DISTRICT_SPAWNS, WORLD_RELICS } from '../../shared/worldMapData';
import { AudioManager } from '../../systems/AudioManager';
import { EventManager } from '../../systems/EventManager';
import type { CharacterId, DistrictId } from '../../types/game';
import { buildAbbasidProps } from '../abbasidAssets3d';
import { ABBASID_PROPS, buildPropColliders, type ModelKey } from '../abbasidProps';
import { AMBIENT_NPCS_3D, buildAmbientNpcDialogue } from '../ambientNpcs3d';
import {
  buildInteriorColliders3d,
  type BuildingDoorPortal3D,
  type BuildingInteriorDef,
  createBuildingInteriorGroup,
  createOutdoorPortalMarkers3D,
  getEnterablePortals3d,
  getInteriorByBuildingId,
} from '../interiors3d';
import { buildBuildingBatches, type Disposable } from '../instancing3d';
import { createEnvironment3D, createNpcScholar3D, type ArticulatedCharacterRig } from '../models3d';
import {
  type AabbCollider3D,
  buildWorldColliders3d,
  planBuildingBatches,
  tileToWorld3d,
} from '../worldLayout3d';
import { createAmbientNpcRecord, updateAmbientNpcList } from './AmbientNpcs';
import type { PlayerController } from './PlayerController';
import type { SceneManager } from './SceneManager';
import type { AmbientNpcRecord, CachedInteriorRoom, LiveRef, PlayerWorldView } from './types';

const LANDMARK_MODELS = new Set<ModelKey>([
  'Round_City_Gate',
  'Abbasid_Congregational_Mosque',
  'Minaret_Tiered',
  'Observatory',
  'Bimaristan_Hospital',
]);

interface QuestNpcRecord {
  id: CharacterId;
  name: string;
  dialogueId: string;
  rig: ArticulatedCharacterRig;
  x: number;
  z: number;
}

interface RelicRecord {
  id: string;
  title: string;
  objectiveId: string;
  unlockEncyclopediaId: string;
  xpReward: number;
  coinReward: number;
  summary: string;
  mesh: THREE.Group;
  x: number;
  z: number;
}

type NearbyPayload = {
  type: 'npc' | 'relic' | 'enter_building' | 'exit_building' | null;
  id: string | null;
  label: string | null;
};

export class WorldManager implements PlayerWorldView {
  /** Outdoor Baghdad (hidden while the player is inside a building or in the classroom). */
  readonly group = new THREE.Group();
  readonly colliders: AabbCollider3D[];
  /** Meshes the follow-camera must not clip through (buildings + landmark props). */
  readonly occluders: THREE.Object3D[] = [];
  activeInterior: CachedInteriorRoom | null = null;

  private readonly interiorStageGroup = new THREE.Group();
  private readonly interiorCache = new Map<string, CachedInteriorRoom>();
  private activeReturnPortal: BuildingDoorPortal3D | null = null;
  /** Class mode: a "locked" room (lobby / exam hall) has no exit door and emits no interior events. */
  lockedRoomId: string | null = null;
  private outdoorReturn: { x: number; z: number } | null = null;
  private readonly doorPortals = getEnterablePortals3d();
  private readonly portalMarkers = createOutdoorPortalMarkers3D();
  private readonly questNpcs: QuestNpcRecord[] = [];
  private readonly outdoorAmbient: AmbientNpcRecord[] = [];
  private readonly relics: RelicRecord[] = [];
  /** GPU resources owned by the world (instanced meshes, merged geometry, materials). */
  private readonly disposables: Disposable[] = [];
  private player: PlayerController | null = null;
  private lastNearbyKey = '';
  private disposed = false;

  constructor(
    private readonly sm: SceneManager,
    private readonly live: LiveRef
  ) {
    const { scene, textures } = sm;
    const cutsceneActive = live.current.cutsceneActive;

    this.group.visible = !cutsceneActive;
    scene.add(this.group);

    this.group.add(createEnvironment3D(textures));

    // Buildings: one template per distinct style/size, flattened per material and drawn with
    // InstancedMesh (see instancing3d.ts) so the drone view stays cheap.
    const buildings = buildBuildingBatches(planBuildingBatches(), textures, this.disposables);
    this.group.add(buildings.group);
    this.occluders.push(...buildings.occluders);

    this.colliders = buildWorldColliders3d();
    this.colliders.push(...buildPropColliders());

    // Extra landmarks & street dressing from the Abbasiyah 3D World pack (OBJ). Loaded in the
    // background: the world is fully playable even if a model fails to load.
    buildAbbasidProps(this.group, this.disposables, ABBASID_PROPS, () => this.disposed)
      .then((built) => {
        for (const [model, meshes] of built.meshesByModel) {
          if (LANDMARK_MODELS.has(model)) this.occluders.push(...meshes);
        }
        sm.nightGlowMaterials = sm.nightGlowMaterials.concat(built.glowMaterials);
      })
      .catch((err) => console.warn('[Abbasiyah] prop loading failed', err));

    // Outdoor enterable building doorway portals
    this.group.add(this.portalMarkers.group);

    // Interior stage group (holds cached building interiors)
    this.interiorStageGroup.visible = false;
    scene.add(this.interiorStageGroup);

    this.buildQuestNpcs();
    this.buildAmbientCitizens();
    this.buildRelics();
  }

  /** Called once by GameEngine after the PlayerController exists. */
  attachPlayer(player: PlayerController): void {
    this.player = player;
  }

  // ---------------------------------------------------------------------------------------
  // Construction helpers
  // ---------------------------------------------------------------------------------------

  private buildQuestNpcs(): void {
    // Main quest scholar 3D NPCs
    for (const npc of NPC_LIST) {
      const rig = createNpcScholar3D(npc);
      const np = tileToWorld3d(npc.x, npc.y);
      rig.root.position.set(np.x, 0, np.z);
      rig.root.rotation.y = Math.atan2(-np.x, -np.z);
      this.group.add(rig.root);
      this.questNpcs.push({
        id: npc.id,
        name: npc.name,
        dialogueId: npc.defaultDialogueId,
        rig,
        x: np.x,
        z: np.z,
      });
    }
  }

  private buildAmbientCitizens(): void {
    // Outdoor ambient patrolling citizens / guards / couriers / students
    for (const spec of AMBIENT_NPCS_3D) {
      if (spec.location !== 'outdoor') continue;
      const rec = createAmbientNpcRecord(spec);
      this.group.add(rec.rig.root);
      this.outdoorAmbient.push(rec);
    }
  }

  private buildRelics(): void {
    const textures = this.sm.textures;
    // 3D floating manuscript & astrolabe relics
    for (const rel of WORLD_RELICS) {
      const rp = tileToWorld3d(rel.x, rel.y);
      const rGroup = new THREE.Group();
      rGroup.position.set(rp.x, 0.9, rp.z);

      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.42, 0.75, 6),
        new THREE.MeshStandardMaterial({
          map: textures.stoneFoundation,
          color: 0xffffff,
          roughness: 0.88,
          flatShading: true,
        })
      );
      pedestal.position.y = -0.52;
      rGroup.add(pedestal);

      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.34, 0),
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xd97706,
          emissiveIntensity: 0.65,
          metalness: 0.55,
          roughness: 0.25,
          flatShading: true,
        })
      );
      orb.position.y = 0.28;
      rGroup.add(orb);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.45, 0.035, 6, 16),
        new THREE.MeshBasicMaterial({ color: 0x5eead4 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.02;
      rGroup.add(ring);

      rGroup.visible = !this.live.current.collected.has(rel.id);
      this.group.add(rGroup);

      this.relics.push({
        id: rel.id,
        title: rel.title,
        objectiveId: rel.objectiveId,
        unlockEncyclopediaId: rel.unlockEncyclopediaId,
        xpReward: rel.xpReward,
        coinReward: rel.coinReward,
        summary: rel.summary,
        mesh: rGroup,
        x: rp.x,
        z: rp.z,
      });
    }
  }

  // ---------------------------------------------------------------------------------------
  // Spaces: outdoors <-> building interiors
  // ---------------------------------------------------------------------------------------

  /** The Object3D remote players / the local player of a given space should be parented to. */
  getSpaceGroup(interiorId: string | null): THREE.Object3D {
    if (interiorId) {
      const room = this.interiorCache.get(interiorId);
      if (room) return room.group;
    }
    return this.group;
  }

  /**
   * Make sure exactly the exploration world is shown (e.g. when React flips `cutsceneActive`
   * off without the director finishing). Returns true when it had to change something.
   */
  ensureOutdoorVisible(): boolean {
    if (this.activeInterior || this.group.visible) return false;
    this.group.visible = true;
    this.interiorStageGroup.visible = false;
    this.sm.setMode('baghdad');
    return true;
  }

  setOutdoorVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  setInteriorStageVisible(visible: boolean): void {
    this.interiorStageGroup.visible = visible;
  }

  private getOrBuildInterior(def: BuildingInteriorDef): CachedInteriorRoom {
    const existing = this.interiorCache.get(def.buildingId);
    if (existing) return existing;

    const built = createBuildingInteriorGroup(def, this.sm.textures);
    const { bounds, colliders: roomColliders } = buildInteriorColliders3d(def);
    const npcs: AmbientNpcRecord[] = [];
    for (const spec of AMBIENT_NPCS_3D) {
      if (spec.location === def.buildingId) {
        const rec = createAmbientNpcRecord(spec);
        built.group.add(rec.rig.root);
        npcs.push(rec);
      }
    }
    built.group.visible = false;
    this.interiorStageGroup.add(built.group);

    const entry: CachedInteriorRoom = {
      def,
      group: built.group,
      exitRing: built.exitRing,
      bounds,
      colliders: roomColliders,
      npcs,
    };
    this.interiorCache.set(def.buildingId, entry);
    return entry;
  }

  enterBuilding(portal: BuildingDoorPortal3D): void {
    const def = getInteriorByBuildingId(portal.buildingId);
    const player = this.player;
    if (!def || !player) return;

    const cached = this.getOrBuildInterior(def);
    for (const room of this.interiorCache.values()) {
      room.group.visible = room.def.buildingId === def.buildingId;
    }

    this.group.visible = false;
    this.interiorStageGroup.visible = true;
    this.activeInterior = cached;
    this.activeReturnPortal = portal;

    player.placeInInterior(cached.group, def.spawnX, def.spawnZ);
    this.sm.setMode('interior');

    this.lastNearbyKey = '';
    AudioManager.playClick();
    EventManager.emit('world:interiorChanged', {
      buildingId: def.buildingId,
      buildingName: def.displayName,
    });
  }

  exitBuilding(): void {
    const portal = this.activeReturnPortal;
    const player = this.player;
    if (!this.activeInterior || !portal || !player) return;

    this.interiorStageGroup.visible = false;
    this.group.visible = true;
    this.activeInterior = null;
    this.activeReturnPortal = null;

    player.placeOutdoors(portal.doorX, portal.doorZ, portal.outsideFacingYaw);
    this.sm.setMode('baghdad');

    this.lastNearbyKey = '';
    AudioManager.playClick();
    EventManager.emit('world:interiorChanged', {
      buildingId: null,
      buildingName: null,
    });
  }

  // ---------------------------------------------------------------------------------------
  // Class mode spaces (lobby / exam hall are interiors without a way out)
  // ---------------------------------------------------------------------------------------

  private showInteriorOnly(cached: CachedInteriorRoom): void {
    for (const room of this.interiorCache.values()) {
      room.group.visible = room.def.buildingId === cached.def.buildingId;
    }
    this.group.visible = false;
    this.interiorStageGroup.visible = true;
    this.activeInterior = cached;
    this.sm.setMode('interior');
    this.lastNearbyKey = '';
  }

  /** World position of a building's door (teacher view: students inside a building are shown at its door). */
  getBuildingDoor(buildingId: string): { x: number; z: number } | null {
    const portal = this.doorPortals.find((p) => p.buildingId === buildingId);
    return portal ? { x: portal.doorX, z: portal.doorZ } : null;
  }

  /** Student: walk into a locked room (no exit prompt, no quest/interior events). */
  enterLockedRoom(buildingId: string): boolean {
    const def = getInteriorByBuildingId(buildingId);
    const player = this.player;
    if (!def || !player) return false;
    if (!this.lockedRoomId && !this.outdoorReturn) {
      this.outdoorReturn = { x: player.position.x, z: player.position.z };
    }
    const cached = this.getOrBuildInterior(def);
    this.showInteriorOnly(cached);
    this.activeReturnPortal = null;
    this.lockedRoomId = buildingId;
    player.placeInInterior(cached.group, def.spawnX, def.spawnZ);
    this.clearNearbyTarget();
    return true;
  }

  /** Student: leave a locked room and stand outdoors again (e.g. before the opening cutscene). */
  leaveLockedRoom(): void {
    const player = this.player;
    if (!this.lockedRoomId || !player) return;
    this.lockedRoomId = null;
    this.activeInterior = null;
    this.activeReturnPortal = null;
    this.interiorStageGroup.visible = false;
    this.group.visible = true;
    const back = this.outdoorReturn ?? { x: player.position.x, z: player.position.z };
    this.outdoorReturn = null;
    player.placeOutdoors(back.x, back.z, 0);
    this.sm.setMode('baghdad');
    this.clearNearbyTarget();
  }

  /** Teacher: look at a space (null = the city, otherwise an interior) without moving any player. */
  viewSpaceAsTeacher(buildingId: string | null): { roomWidth: number; roomDepth: number; roomHeight: number } | null {
    if (!buildingId) {
      this.activeInterior = null;
      this.lockedRoomId = null;
      this.interiorStageGroup.visible = false;
      this.group.visible = true;
      this.sm.setMode('baghdad');
      return null;
    }
    const def = getInteriorByBuildingId(buildingId);
    if (!def) return null;
    const cached = this.getOrBuildInterior(def);
    this.showInteriorOnly(cached);
    this.lockedRoomId = buildingId;
    return { roomWidth: def.roomWidth, roomDepth: def.roomDepth, roomHeight: def.roomHeight };
  }

  /** HUD "teleport to district" button. */
  teleportToDistrict(district: DistrictId): void {
    const player = this.player;
    if (!player) return;
    if (this.activeInterior) this.exitBuilding();
    const sp = DISTRICT_SPAWNS[district];
    if (!sp) return;
    const wp = tileToWorld3d(sp.x, sp.y);
    player.teleportToWorld(wp.x, wp.z);
    EventManager.emit('world:playerMoved', {
      tileX: sp.x,
      tileY: sp.y,
      district,
    });
  }

  // ---------------------------------------------------------------------------------------
  // Interaction
  // ---------------------------------------------------------------------------------------

  private canInteract(): boolean {
    return !(
      this.live.current.cutsceneActive ||
      this.player?.isInputFrozen ||
      DialogueManager.getSnapshot().isActive
    );
  }

  /** [E]: act on the best target near the player. */
  interact(): void {
    const player = this.player;
    if (!player || !this.canInteract()) return;
    const px = player.position.x;
    const pz = player.position.z;
    const playerName = this.live.current.playerName;
    const collected = this.live.current.collected;

    if (this.activeInterior) {
      const exitDist = Math.hypot(
        this.activeInterior.def.exitDoorX - px,
        this.activeInterior.def.exitDoorZ - pz
      );
      if (exitDist < 2.25 && !this.lockedRoomId) {
        this.exitBuilding();
        return;
      }

      let bestIndoorNpc: AmbientNpcRecord | null = null;
      let bestDist = 3.6;
      for (const npc of this.activeInterior.npcs) {
        const d = Math.hypot(npc.x - px, npc.z - pz);
        if (d < bestDist) {
          bestDist = d;
          bestIndoorNpc = npc;
        }
      }
      if (bestIndoorNpc) {
        AudioManager.playClick();
        DialogueManager.startAdhocDialogue(buildAmbientNpcDialogue(bestIndoorNpc.spec, playerName));
      }
      return;
    }

    // Outdoor priority: doorway threshold if standing directly on it (<2.15m), else quest scholars,
    // portals, relics, living citizens.
    let bestPortal: BuildingDoorPortal3D | null = null;
    let bestPortalDist = 2.45;
    for (const portal of this.doorPortals) {
      const d = Math.hypot(portal.doorX - px, portal.doorZ - pz);
      if (d < bestPortalDist) {
        bestPortalDist = d;
        bestPortal = portal;
      }
    }

    let bestNpc: QuestNpcRecord | null = null;
    let bestNpcDist = 4.6;
    for (const npc of this.questNpcs) {
      const d = Math.hypot(npc.x - px, npc.z - pz);
      if (d < bestNpcDist) {
        bestNpcDist = d;
        bestNpc = npc;
      }
    }

    if (bestPortal && bestPortalDist < 2.15 && (!bestNpc || bestPortalDist <= bestNpcDist)) {
      this.enterBuilding(bestPortal);
      return;
    }

    if (bestNpc) {
      AudioManager.playClick();
      EventManager.emit('npc:talked', { npcId: bestNpc.id });
      DialogueManager.startDialogue(bestNpc.dialogueId);
      return;
    }

    if (bestPortal) {
      this.enterBuilding(bestPortal);
      return;
    }

    for (const rel of this.relics) {
      if (!rel.mesh.visible || collected.has(rel.id)) continue;
      const d = Math.hypot(rel.x - px, rel.z - pz);
      if (d < 4.0) {
        collected.add(rel.id);
        rel.mesh.visible = false;
        AudioManager.playSuccess();
        EventManager.emit('quest:completeObjective', { objectiveId: rel.objectiveId });
        EventManager.emit('reward:grant', {
          xp: rel.xpReward,
          coins: rel.coinReward,
          unlockEncyclopediaId: rel.unlockEncyclopediaId,
          reason: `Relik ditemukan: ${rel.title}`,
        });
        return;
      }
    }

    let bestAmbient: AmbientNpcRecord | null = null;
    let bestAmbientDist = 3.5;
    for (const npc of this.outdoorAmbient) {
      const d = Math.hypot(npc.x - px, npc.z - pz);
      if (d < bestAmbientDist) {
        bestAmbientDist = d;
        bestAmbient = npc;
      }
    }
    if (bestAmbient) {
      AudioManager.playClick();
      DialogueManager.startAdhocDialogue(buildAmbientNpcDialogue(bestAmbient.spec, playerName));
    }
  }

  /** Recompute the [E] prompt for the player's position and emit it when it changes. */
  updateNearbyTarget(): void {
    const player = this.player;
    if (!player) return;
    const px = player.position.x;
    const pz = player.position.z;
    const collected = this.live.current.collected;

    let nearbyKey = 'none';
    let nearbyPayload: NearbyPayload = { type: null, id: null, label: null };

    if (this.activeInterior) {
      const interior = this.activeInterior;
      const exitDist = Math.hypot(interior.def.exitDoorX - px, interior.def.exitDoorZ - pz);
      if (exitDist < 2.25 && !this.lockedRoomId) {
        nearbyKey = `exit:${interior.def.buildingId}`;
        nearbyPayload = {
          type: 'exit_building',
          id: interior.def.buildingId,
          label: 'Keluar ke Kota Baghdad [E]',
        };
      } else {
        let minDist = 3.6;
        for (const npc of interior.npcs) {
          const d = Math.hypot(npc.x - px, npc.z - pz);
          if (d < minDist) {
            minDist = d;
            nearbyKey = `ambient:${npc.spec.id}`;
            nearbyPayload = {
              type: 'npc',
              id: npc.spec.id,
              label: `Bicara: ${npc.spec.profile.name} [E]`,
            };
          }
        }
      }
    } else {
      let minPortalDist = 2.45;
      let closestPortal: BuildingDoorPortal3D | null = null;
      for (const portal of this.doorPortals) {
        const d = Math.hypot(portal.doorX - px, portal.doorZ - pz);
        if (d < minPortalDist) {
          minPortalDist = d;
          closestPortal = portal;
        }
      }

      let minNpcDist = 4.6;
      let closestNpc: QuestNpcRecord | null = null;
      for (const npc of this.questNpcs) {
        const d = Math.hypot(npc.x - px, npc.z - pz);
        if (d < minNpcDist) {
          minNpcDist = d;
          closestNpc = npc;
        }
      }

      if (closestPortal && minPortalDist < 2.15 && (!closestNpc || minPortalDist <= minNpcDist)) {
        nearbyKey = `enter:${closestPortal.buildingId}`;
        nearbyPayload = {
          type: 'enter_building',
          id: closestPortal.buildingId,
          label: `Masuk: ${closestPortal.displayName} [E]`,
        };
      } else if (closestNpc) {
        nearbyKey = `npc:${closestNpc.id}`;
        nearbyPayload = {
          type: 'npc',
          id: closestNpc.id,
          label: `Bicara: ${closestNpc.name} [E]`,
        };
      } else if (closestPortal) {
        nearbyKey = `enter:${closestPortal.buildingId}`;
        nearbyPayload = {
          type: 'enter_building',
          id: closestPortal.buildingId,
          label: `Masuk: ${closestPortal.displayName} [E]`,
        };
      }
      if (nearbyPayload.type === null) {
        for (const rel of this.relics) {
          if (!rel.mesh.visible || collected.has(rel.id)) continue;
          const d = Math.hypot(rel.x - px, rel.z - pz);
          if (d < 4.0) {
            nearbyKey = `relic:${rel.id}`;
            nearbyPayload = {
              type: 'relic',
              id: rel.id,
              label: `Ambil: ${rel.title} [E]`,
            };
            break;
          }
        }
      }
      if (nearbyPayload.type === null) {
        let minAmbientDist = 3.5;
        for (const npc of this.outdoorAmbient) {
          const d = Math.hypot(npc.x - px, npc.z - pz);
          if (d < minAmbientDist) {
            minAmbientDist = d;
            nearbyKey = `ambient:${npc.spec.id}`;
            nearbyPayload = {
              type: 'npc',
              id: npc.spec.id,
              label: `Bicara: ${npc.spec.profile.name} [E]`,
            };
          }
        }
      }
    }

    if (nearbyKey !== this.lastNearbyKey) {
      this.lastNearbyKey = nearbyKey;
      EventManager.emit('world:nearbyTarget', nearbyPayload);
    }
  }

  /** Teacher / spectator: clear any stale [E] prompt. */
  clearNearbyTarget(): void {
    if (this.lastNearbyKey === 'none' || this.lastNearbyKey === '') return;
    this.lastNearbyKey = 'none';
    EventManager.emit('world:nearbyTarget', { type: null, id: null, label: null });
  }

  // ---------------------------------------------------------------------------------------
  // Per-frame animation
  // ---------------------------------------------------------------------------------------

  private animateRelics(dt: number, nowMs: number): void {
    const collected = this.live.current.collected;
    for (const rel of this.relics) {
      rel.mesh.visible = !collected.has(rel.id);
      if (rel.mesh.visible) {
        rel.mesh.rotation.y += dt * 1.6;
        rel.mesh.position.y = 0.85 + Math.sin(nowMs * 0.003 + rel.x) * 0.14;
      }
    }
  }

  private animateQuestNpcMarkers(dt: number, idleClock: number, withIdlePose: boolean): void {
    for (const npc of this.questNpcs) {
      if (npc.rig.markerMesh) {
        npc.rig.markerMesh.rotation.y += dt * 1.8;
        npc.rig.markerMesh.position.y = 2.28 + Math.sin(idleClock * 4.0 + npc.x) * 0.1;
      }
      if (withIdlePose) {
        npc.rig.spinePivot.rotation.x = Math.sin(idleClock * 1.8 + npc.x) * 0.025;
        npc.rig.headPivot.rotation.y = Math.sin(idleClock * 0.85 + npc.z) * 0.09;
        npc.rig.leftForearmPivot.rotation.x = -0.22;
        npc.rig.rightForearmPivot.rotation.x = -0.22;
      }
    }
  }

  /** Cutscene fly-in: keep the city alive while the camera swoops in. */
  animateArrival(dt: number, nowMs: number, idleClock: number, px: number, pz: number): void {
    this.animateRelics(dt, nowMs);
    this.animateQuestNpcMarkers(dt, idleClock, false);
    updateAmbientNpcList(this.outdoorAmbient, px, pz, dt, idleClock, false);
  }

  /**
   * Normal gameplay animation. `focusX/focusZ` is who the citizens react to (the local player,
   * or a far-away point for the teacher drone).
   */
  update(
    dt: number,
    nowMs: number,
    idleClock: number,
    focusX: number,
    focusZ: number,
    pauseForDialogue: boolean
  ): void {
    if (!this.activeInterior) {
      this.animateRelics(dt, nowMs);

      for (const ring of this.portalMarkers.rings) {
        const pulse = 0.92 + Math.sin(idleClock * 3.4) * 0.08;
        ring.scale.set(pulse, pulse, 1);
      }

      this.animateQuestNpcMarkers(dt, idleClock, true);
      updateAmbientNpcList(this.outdoorAmbient, focusX, focusZ, dt, idleClock, pauseForDialogue);
    } else {
      const pulse = 0.92 + Math.sin(idleClock * 3.4) * 0.08;
      this.activeInterior.exitRing.scale.set(pulse, pulse, 1);
      updateAmbientNpcList(this.activeInterior.npcs, focusX, focusZ, dt, idleClock, pauseForDialogue);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.disposables.forEach((d) => d.dispose());
    this.disposables.length = 0;
  }
}
