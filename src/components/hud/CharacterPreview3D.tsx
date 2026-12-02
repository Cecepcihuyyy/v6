import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createStudentCharacter3D, type ArticulatedCharacterRig } from '../../game3d/models3d';
import type { PlayerAvatarGender } from '../../types/game';

interface CharacterPreview3DProps {
  gender: PlayerAvatarGender;
}

export function CharacterPreview3D({ gender }: CharacterPreview3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const genderRef = useRef<PlayerAvatarGender>(gender);
  genderRef.current = gender;

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') as WebGL2RenderingContext | null;
    const rendererInfo = probeGl ? String(probeGl.getParameter(probeGl.RENDERER) ?? '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererInfo
    );

    const w = container.clientWidth || 320;
    const h = container.clientHeight || 260;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const gl = renderer.getContext() as WebGL2RenderingContext;
    let disposed = false;
    let rafId = 0;
    let timerId = 0;

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      if (isSoftwareGl && typeof gl.fenceSync === 'function') {
        const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        if (fence) {
          gl.clientWaitSync(fence, 0, 0);
          gl.deleteSync(fence);
        }
        timerId = window.setTimeout(cb, 150);
      } else {
        rafId = window.requestAnimationFrame(cb);
      }
    };

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 30);
    camera.position.set(0, 1.06, 3.65);
    camera.lookAt(0, 0.86, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.65;

    const hemi = new THREE.HemisphereLight(0xbbe1fa, 0x8d6e4e, 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.0);
    keyLight.position.set(2.4, 4.0, 3.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x5eead4, 0.75);
    rimLight.position.set(-2.6, 2.5, -2.5);
    scene.add(rimLight);

    // Ornate Pedestal Disc
    const pedestal = new THREE.Group();
    const baseStone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.76, 0.12, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.15 })
    );
    baseStone.position.y = -0.06;
    const goldTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.69, 0.02, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0xd4a853, roughness: 0.3, metalness: 0.75 })
    );
    goldTrim.rotation.x = Math.PI / 2;
    pedestal.add(baseStone, goldTrim);
    scene.add(pedestal);

    let builtGender: PlayerAvatarGender = genderRef.current;
    let rig: ArticulatedCharacterRig = createStudentCharacter3D(builtGender);
    scene.add(rig.root);

    let yaw = 0.28;
    let isDragging = false;
    let lastX = 0;
    let idleTime = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      yaw += dx * 0.012;
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 320;
      const nh = container.clientHeight || 260;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    let prevTime = performance.now();
    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min(0.25, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      idleTime += dt;

      if (genderRef.current !== builtGender) {
        builtGender = genderRef.current;
        scene.remove(rig.root);
        rig = createStudentCharacter3D(builtGender);
        scene.add(rig.root);
      }

      if (!isDragging) {
        yaw += dt * 0.48;
      }
      rig.root.rotation.y = yaw;
      rig.spinePivot.rotation.x = Math.sin(idleTime * 2.2) * 0.025;
      rig.headPivot.rotation.y = Math.sin(idleTime * 1.1) * 0.08;
      rig.leftForearmPivot.rotation.x = -0.24;
      rig.rightForearmPivot.rotation.x = -0.24;

      renderer.render(scene, camera);
      afterDraw(tick);
    };

    afterDraw(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-56 sm:h-64 rounded-xl bg-gradient-to-b from-[#17253B] via-[#111B2E] to-[#0B101B] border border-[#D4A853]/35 overflow-hidden select-none">
      <div
        ref={hostRef}
        data-testid="character-preview-3d"
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />
      <div className="pointer-events-none absolute top-2.5 right-2.5 px-2.5 py-1 rounded bg-[#0B101B]/85 border border-white/10 text-[10px] text-[#CBD5E1]">
        Seret untuk putar 360°
      </div>
    </div>
  );
}
