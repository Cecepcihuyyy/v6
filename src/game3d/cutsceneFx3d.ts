import * as THREE from 'three';
import { smoothstep } from './cutsceneTimeline';

/**
 * Visual effects for the opening cutscene: window light shafts, floating dust, the glowing
 * artifact halo/light and the swirling portal particles. All driven from one `update(t)`.
 */

function makeGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,236,170,1)');
    grad.addColorStop(0.35, 'rgba(255,196,90,0.55)');
    grad.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface ClassroomFx {
  group: THREE.Group;
  update: (t: number, dt: number) => void;
  dispose: () => void;
}

export function createClassroomFx(): ClassroomFx {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // ---- Window light shafts -------------------------------------------------
  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xfff1c9,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shaftGeo = new THREE.PlaneGeometry(2.0, 5.3);
  disposables.push(shaftMat, shaftGeo);
  const shafts: THREE.Group[] = [];
  [-2.2, 1.4].forEach((wz) => {
    const pivot = new THREE.Group();
    pivot.position.set(-4.5, 1.6, wz);
    pivot.rotation.z = 0.92;
    const plane = new THREE.Mesh(shaftGeo, shaftMat);
    plane.rotation.y = Math.PI / 2;
    pivot.add(plane);
    group.add(pivot);
    shafts.push(pivot);
  });

  // ---- Dust motes -----------------------------------------------------------
  const dustCount = 140;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    dustPos[i * 3] = -6 + Math.random() * 9;
    dustPos[i * 3 + 1] = 0.3 + Math.random() * 3.6;
    dustPos[i * 3 + 2] = -4 + Math.random() * 9;
    dustSeed[i * 3] = Math.random() * Math.PI * 2;
    dustSeed[i * 3 + 1] = 0.2 + Math.random() * 0.5;
    dustSeed[i * 3 + 2] = Math.random() * Math.PI * 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffefc2,
    size: 0.05,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  group.add(dust);
  disposables.push(dustGeo, dustMat);

  // ---- Artifact halo + light ------------------------------------------------
  const glowTex = makeGlowTexture();
  disposables.push(glowTex);
  const haloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(haloMat);
  const halo = new THREE.Sprite(haloMat);
  halo.position.set(0, 1.25, -1.2);
  halo.scale.setScalar(0.8);
  group.add(halo);

  const artifactLight = new THREE.PointLight(0xffc55a, 0, 8, 2);
  artifactLight.position.set(0, 1.4, -1.0);
  group.add(artifactLight);

  // ---- Portal spiral particles ---------------------------------------------
  const spiralCount = 160;
  const spiralPos = new Float32Array(spiralCount * 3);
  const spiralSeed = new Float32Array(spiralCount * 3);
  for (let i = 0; i < spiralCount; i += 1) {
    spiralSeed[i * 3] = Math.random() * Math.PI * 2; // angle
    spiralSeed[i * 3 + 1] = Math.random(); // phase along the column
    spiralSeed[i * 3 + 2] = 0.6 + Math.random() * 0.8; // speed
  }
  const spiralGeo = new THREE.BufferGeometry();
  spiralGeo.setAttribute('position', new THREE.BufferAttribute(spiralPos, 3));
  const spiralMat = new THREE.PointsMaterial({
    color: 0x7ff5df,
    size: 0.09,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const spiral = new THREE.Points(spiralGeo, spiralMat);
  spiral.frustumCulled = false;
  spiral.position.set(0, 0.1, -0.58);
  group.add(spiral);
  disposables.push(spiralGeo, spiralMat);

  const update = (t: number, dt: number) => {
    // Shafts breathe slightly and brighten when the artifact wakes.
    const shaftBase = 0.12 + Math.sin(t * 0.8) * 0.02;
    shaftMat.opacity = shaftBase * (1 - 0.55 * smoothstep(14, 17, t));
    shafts.forEach((s, i) => {
      s.rotation.z = 0.92 + Math.sin(t * 0.35 + i) * 0.015;
    });

    // Dust drifts; speeds up when the portal appears.
    const swirl = 1 + 3 * smoothstep(18, 21, t);
    const arr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < dustCount; i += 1) {
      const s = dustSeed[i * 3];
      const sp = dustSeed[i * 3 + 1];
      const ph = dustSeed[i * 3 + 2];
      dustPos[i * 3] += Math.sin(t * 0.4 * swirl + s) * 0.0025 * swirl;
      dustPos[i * 3 + 1] += Math.sin(t * 0.7 + ph) * 0.0015 + 0.0016 * sp * swirl;
      dustPos[i * 3 + 2] += Math.cos(t * 0.35 * swirl + ph) * 0.0025 * swirl;
      if (dustPos[i * 3 + 1] > 4.1) dustPos[i * 3 + 1] = 0.3;
    }
    arr.needsUpdate = true;
    dustMat.opacity = 0.5 + 0.2 * smoothstep(10, 15, t);

    // Artifact halo + light ramp up from the "notice" beat onward.
    const wake = smoothstep(9.0, 14.5, t);
    const rise = smoothstep(14.2, 16.5, t);
    const pulse = 1 + Math.sin(t * 6.5) * 0.12;
    haloMat.opacity = Math.min(1, wake * 0.9 + rise * 0.1);
    halo.scale.setScalar((0.7 + wake * 0.9 + rise * 1.6) * pulse);
    halo.position.y = 1.2 + rise * 0.35;
    artifactLight.intensity = (wake * 3.5 + rise * 6) * pulse;

    // Portal spiral.
    const portalK = smoothstep(18.3, 20.6, t);
    spiralMat.opacity = portalK * 0.95;
    if (portalK > 0.001) {
      const arr2 = spiralGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < spiralCount; i += 1) {
        const a0 = spiralSeed[i * 3];
        const ph = spiralSeed[i * 3 + 1];
        const spd = spiralSeed[i * 3 + 2];
        const life = (ph + t * 0.35 * spd) % 1;
        const radius = 1.15 * (1 - life * 0.8) * (0.55 + portalK * 0.45);
        const ang = a0 + t * (2.4 + spd) + life * 5;
        spiralPos[i * 3] = Math.cos(ang) * radius;
        spiralPos[i * 3 + 1] = life * 3.0;
        spiralPos[i * 3 + 2] = Math.sin(ang) * radius;
      }
      arr2.needsUpdate = true;
    }
    void dt;
  };

  return {
    group,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/** A soft light column that marks the player's landing spot during the arrival shot. */
export function createArrivalBeam(): {
  group: THREE.Group;
  update: (arrivalSeconds: number) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff0b8,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const coreGeo = new THREE.CylinderGeometry(0.9, 1.2, 26, 20, 1, true);
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.position.y = 13;
  group.add(core);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x5eead4,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ringGeo = new THREE.RingGeometry(0.9, 1.25, 40);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.09;
  group.add(ring);
  group.visible = false;

  return {
    group,
    update: (s: number) => {
      const fadeOut = 1 - smoothstep(2.2, 6.2, s);
      group.visible = fadeOut > 0.01;
      coreMat.opacity = 0.42 * fadeOut;
      ringMat.opacity = 0.85 * fadeOut;
      const grow = 1 + smoothstep(0, 3, s) * 0.8;
      ring.scale.set(grow, 1, grow);
      core.scale.set(1 - smoothstep(2, 6, s) * 0.7, 1, 1 - smoothstep(2, 6, s) * 0.7);
    },
    dispose: () => {
      coreMat.dispose();
      coreGeo.dispose();
      ringMat.dispose();
      ringGeo.dispose();
    },
  };
}
