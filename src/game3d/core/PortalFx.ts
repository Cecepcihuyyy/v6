/**
 * PortalFx: the teleport portal that carries a student from Baghdad to the exam hall.
 * A glowing ring + rotating inner ring + light column grow around the player, the screen flashes
 * (DOM flash driven by the same timing constants) and at SWITCH_AT the space is swapped.
 */
import * as THREE from 'three';

export const PORTAL_FX_MS = 2200;
/** Fraction of the effect at which the destination space replaces the current one. */
export const PORTAL_SWITCH_AT = 0.62;

export class PortalFx {
  readonly group = new THREE.Group();
  private readonly outer: THREE.Mesh;
  private readonly inner: THREE.Mesh;
  private readonly column: THREE.Mesh;
  private readonly light = new THREE.PointLight(0x5eead4, 0, 14, 2);
  private elapsedMs = -1;
  private switched = false;
  private onSwitch: (() => void) | null = null;
  private onDone: (() => void) | null = null;

  constructor() {
    const ringMat = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false });
    this.outer = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.07, 8, 40), ringMat(0x14b8a6));
    this.inner = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 8, 32), ringMat(0xfde68a));
    this.outer.rotation.x = this.inner.rotation.x = Math.PI / 2;
    this.column = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.4, 9, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x99f6e4, transparent: true, opacity: 0, side: THREE.DoubleSide,
        depthWrite: false, blending: THREE.AdditiveBlending,
      })
    );
    this.column.position.y = 4.5;
    this.group.add(this.outer, this.inner, this.column, this.light);
    this.light.position.y = 1.5;
    this.group.visible = false;
  }

  get playing(): boolean {
    return this.elapsedMs >= 0;
  }

  /** Start the effect at a world position. `onSwitch` fires once at PORTAL_SWITCH_AT. */
  play(parent: THREE.Object3D, x: number, z: number, onSwitch: () => void, onDone?: () => void): void {
    parent.add(this.group);
    this.group.position.set(x, 0.06, z);
    this.group.visible = true;
    this.elapsedMs = 0;
    this.switched = false;
    this.onSwitch = onSwitch;
    this.onDone = onDone ?? null;
  }

  update(rawDtSec: number): void {
    if (this.elapsedMs < 0) return;
    this.elapsedMs += rawDtSec * 1000;
    const k = Math.min(1, this.elapsedMs / PORTAL_FX_MS);
    const grow = Math.min(1, k / 0.35);
    const fadeOut = k > PORTAL_SWITCH_AT ? 1 - (k - PORTAL_SWITCH_AT) / (1 - PORTAL_SWITCH_AT) : 1;
    const s = 0.2 + 0.8 * (1 - (1 - grow) ** 3);
    this.outer.scale.setScalar(s);
    this.inner.scale.setScalar(s * (1 + 0.12 * Math.sin(k * 40)));
    this.inner.rotation.z += rawDtSec * 5;
    (this.outer.material as THREE.MeshBasicMaterial).opacity = 0.9 * fadeOut;
    (this.inner.material as THREE.MeshBasicMaterial).opacity = 0.9 * fadeOut;
    (this.column.material as THREE.MeshBasicMaterial).opacity = 0.55 * Math.min(1, k / 0.5) * fadeOut;
    this.column.scale.set(1 - 0.5 * k, 1, 1 - 0.5 * k);
    this.light.intensity = 40 * Math.min(1, k / 0.4) * fadeOut;

    if (!this.switched && k >= PORTAL_SWITCH_AT) {
      this.switched = true;
      this.onSwitch?.();
    }
    if (k >= 1) this.stop();
  }

  private stop(): void {
    this.elapsedMs = -1;
    this.group.visible = false;
    this.group.parent?.remove(this.group);
    const done = this.onDone;
    this.onSwitch = this.onDone = null;
    done?.();
  }

  dispose(): void {
    this.group.parent?.remove(this.group);
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose?.();
    });
  }
}
