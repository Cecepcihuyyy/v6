/**
 * SceneManager: owns the WebGL renderer, scene, main camera, lighting, the day/night cycle,
 * resize handling and the render loop (including the software-WebGL pacing guard).
 *
 * Everything else (world, player, cutscene, drone) draws into `scene` and drives `camera`;
 * they get a callback every frame through `setFrameHandler`.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EventManager } from '../../systems/EventManager';
import {
  advanceTime,
  formatClock,
  getPeriodLabel,
  getSkyState,
  getSunDirection,
  START_TIME_OF_DAY,
  type SkyState,
} from '../dayNight';
import { createProceduralTextures, type ProceduralTextureSet } from '../textures3d';
import type { FrameInfo } from './types';

/** What the scene currently looks like; decides fog, background and which lighting rig applies. */
export type AtmosphereMode = 'classroom' | 'arrival' | 'baghdad' | 'interior';

interface FogRange {
  near: number;
  far: number;
}

const FOG: Record<AtmosphereMode, FogRange> = {
  classroom: { near: 18, far: 42 },
  arrival: { near: 40, far: 170 },
  baghdad: { near: 28, far: 115 },
  interior: { near: 10, far: 28 },
};

/** The drone sees the whole city from far above, so fog and far-plane are pushed out. */
const DRONE_FOG: FogRange = { near: 120, far: 330 };
const DRONE_FAR = 360;
const GAMEPLAY_FAR = 180;

export class SceneManager {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly textures: ProceduralTextureSet;
  readonly hemiLight: THREE.HemisphereLight;
  readonly sunLight: THREE.DirectionalLight;
  readonly isSoftwareGl: boolean;
  readonly isCoarsePointer: boolean;

  /** Emissive materials that glow at night (lanterns, windows). Set by WorldManager. */
  nightGlowMaterials: THREE.MeshStandardMaterial[] = [];
  timeOfDay = START_TIME_OF_DAY;

  private mode: AtmosphereMode;
  private droneView = false;
  private readonly classroomFogColor = new THREE.Color(0xefe6d5);
  private readonly classroomBgColor = new THREE.Color(0xefe6d5);
  private readonly baghdadFogColor = new THREE.Color(0xd7c3a3);
  private readonly interiorFogColor = new THREE.Color(0x281c14);
  private readonly pmrem: THREE.PMREMGenerator;
  private readonly envTarget: THREE.WebGLRenderTarget;
  private readonly sunDir = new THREE.Vector3();
  private readonly gl: WebGL2RenderingContext;
  private readonly container: HTMLElement;
  private resizeObserver: ResizeObserver | null = null;

  private frameHandler: ((frame: FrameInfo) => void) | null = null;
  private rafId: number | null = null;
  private timeoutId: number | null = null;
  private lastTimeMs = 0;
  private lastClockBucket = -1;
  private errorCount = 0;
  private disposed = false;

  constructor(container: HTMLElement, opts: { startInCutscene: boolean }) {
    this.container = container;

    // 1. Detect software WebGL (SwiftShader / llvmpipe) to keep rendering smooth & crash-free
    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') as WebGL2RenderingContext | null;
    const debugExt = probeGl ? probeGl.getExtension('WEBGL_debug_renderer_info') : null;
    const maskedRenderer = probeGl ? String(probeGl.getParameter(probeGl.RENDERER) ?? '') : '';
    const unmaskedRenderer =
      probeGl && debugExt
        ? String(probeGl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) ?? '')
        : '';
    this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      `${maskedRenderer} ${unmaskedRenderer}`
    );

    // Mobile optimiser (port of AbbasiyahMobileOptimizer): lighter pixel ratio & shadows on touch devices.
    this.isCoarsePointer =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isCoarsePointer,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(
      this.isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio || 1, this.isCoarsePointer ? 1.5 : 2)
    );
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = !this.isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);
    this.renderer = renderer;
    this.gl = renderer.getContext() as WebGL2RenderingContext;

    this.mode = opts.startInCutscene ? 'classroom' : 'baghdad';
    this.scene = new THREE.Scene();
    this.scene.background = opts.startInCutscene ? this.classroomBgColor : this.baghdadFogColor;
    this.scene.fog = new THREE.Fog(
      opts.startInCutscene ? 0xefe6d5 : 0xd7c3a3,
      26,
      115
    );

    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.2, GAMEPLAY_FAR);

    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envTarget = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = 0.55;

    this.hemiLight = new THREE.HemisphereLight(0xaad4f5, 0xc79b6b, 0.95);
    this.scene.add(this.hemiLight);

    const sun = new THREE.DirectionalLight(0xfff3dc, 2.15);
    sun.position.set(28, 42, 24);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(this.isCoarsePointer ? 512 : 1024, this.isCoarsePointer ? 512 : 1024);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 115;
    const d = 48;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0008;
    this.scene.add(sun);
    this.sunLight = sun;

    this.textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
    this.applyFogRange();

    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.onResize);
      this.resizeObserver.observe(container);
    }
  }

  // ---------------------------------------------------------------------------------------
  // Atmosphere (background, fog, lighting rig)
  // ---------------------------------------------------------------------------------------

  getMode(): AtmosphereMode {
    return this.mode;
  }

  /** Switch the whole look of the scene: classroom cutscene, aerial arrival, outdoors or interior. */
  setMode(mode: AtmosphereMode): void {
    this.mode = mode;
    const fog = this.scene.fog;
    switch (mode) {
      case 'classroom':
        this.classroomBgColor.copy(this.classroomFogColor);
        this.scene.background = this.classroomBgColor;
        if (fog instanceof THREE.Fog) fog.color.copy(this.classroomFogColor);
        this.applyInteriorLighting();
        break;
      case 'interior':
        this.scene.background = this.interiorFogColor;
        if (fog instanceof THREE.Fog) fog.color.copy(this.interiorFogColor);
        this.applyInteriorLighting();
        break;
      case 'arrival':
      case 'baghdad':
        this.scene.background = this.baghdadFogColor;
        if (fog instanceof THREE.Fog) fog.color.copy(this.baghdadFogColor);
        this.applySky();
        break;
    }
    this.applyFogRange();
  }

  /** Teacher drone view: pushes fog and the far plane out so the whole city stays visible. */
  setDroneView(on: boolean): void {
    if (this.droneView === on) return;
    this.droneView = on;
    this.camera.far = on ? DRONE_FAR : GAMEPLAY_FAR;
    this.camera.updateProjectionMatrix();
    this.applyFogRange();
  }

  private applyFogRange(): void {
    const fog = this.scene.fog;
    if (!(fog instanceof THREE.Fog)) return;
    const range = this.droneView && this.mode === 'baghdad' ? DRONE_FOG : FOG[this.mode];
    fog.near = range.near;
    fog.far = range.far;
  }

  /** Dims the classroom while the artefact awakens (dim = 0..1). Does not mutate the base fog colour. */
  setClassroomDimming(dim: number, dimColor: THREE.Color): void {
    this.hemiLight.intensity = 0.95 * (1 - dim * 0.5);
    this.sunLight.intensity = 2.15 * (1 - dim * 0.7);
    this.classroomBgColor.copy(this.classroomFogColor).lerp(dimColor, dim * 0.8);
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color.copy(this.classroomBgColor);
  }

  applyInteriorLighting(): void {
    this.sunLight.color.setHex(0xfff3dc);
    this.sunLight.intensity = 2.15;
    this.hemiLight.color.setHex(0xaad4f5);
    this.hemiLight.groundColor.setHex(0xc79b6b);
    this.hemiLight.intensity = 1.15;
    this.renderer.toneMappingExposure = 1.06;
    this.scene.environmentIntensity = 0.55;
  }

  // ---------------------------------------------------------------------------------------
  // Day / night
  // ---------------------------------------------------------------------------------------

  resetTimeOfDay(): void {
    this.timeOfDay = START_TIME_OF_DAY;
  }

  advanceTimeOfDay(dt: number): void {
    this.timeOfDay = advanceTime(this.timeOfDay, dt);
  }

  getSky(): SkyState {
    return getSkyState(this.timeOfDay);
  }

  /** Apply the sky for the current time of day (sun, hemisphere, exposure, fog colour, night glow). */
  applySky(): void {
    const sky = this.getSky();
    const dir = getSunDirection(sky);
    this.sunDir.set(dir[0], dir[1], dir[2]).multiplyScalar(62);
    this.sunLight.position.copy(this.sunDir);
    this.sunLight.color.setHex(sky.sunColor);
    this.sunLight.intensity = sky.sunIntensity;
    this.hemiLight.color.setHex(sky.hemiSky);
    this.hemiLight.groundColor.setHex(sky.hemiGround);
    this.hemiLight.intensity = sky.hemiIntensity;
    this.renderer.toneMappingExposure = sky.exposure;
    this.scene.environmentIntensity = sky.envIntensity;
    this.baghdadFogColor.setHex(sky.fogColor);
    if (this.mode === 'baghdad' && this.scene.fog instanceof THREE.Fog) {
      this.scene.background = this.baghdadFogColor;
      this.scene.fog.color.copy(this.baghdadFogColor);
    }
    for (const m of this.nightGlowMaterials) {
      m.emissiveIntensity = 0.12 + sky.night * 2.4;
    }
  }

  emitTimeOfDay(force = false): void {
    const bucket = Math.floor(this.timeOfDay * 288); // every 5 game minutes
    if (!force && bucket === this.lastClockBucket) return;
    this.lastClockBucket = bucket;
    EventManager.emit('world:timeOfDay', {
      clock: formatClock(this.timeOfDay),
      period: getPeriodLabel(this.timeOfDay),
      night: getSkyState(this.timeOfDay).night,
    });
  }

  // ---------------------------------------------------------------------------------------
  // Resize + render loop
  // ---------------------------------------------------------------------------------------

  private readonly onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  /** Draw calls / triangles of the last frame: handy to check the drone view stays cheap. */
  getRenderStats(): { drawCalls: number; triangles: number; geometries: number; textures: number } {
    const info = this.renderer.info;
    return {
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
    };
  }

  /** Registers the per-frame simulation callback (called before every render). */
  setFrameHandler(handler: (frame: FrameInfo) => void): void {
    this.frameHandler = handler;
  }

  start(): void {
    this.lastTimeMs = performance.now();
    this.afterDraw(this.tick);
  }

  /** Software GL needs a fence + a pause between frames or it starves the main thread. */
  private afterDraw(cb: () => void): void {
    const gl = this.gl;
    if (this.isSoftwareGl && typeof gl.fenceSync === 'function') {
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (fence) {
        gl.clientWaitSync(fence, 0, 0);
        gl.deleteSync(fence);
      }
      this.timeoutId = window.setTimeout(cb, 260);
    } else {
      this.rafId = window.requestAnimationFrame(cb);
    }
  }

  private readonly tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = Math.max(0.001, (nowMs - this.lastTimeMs) / 1000);
    const dt = Math.min(rawDt, this.isSoftwareGl ? 0.35 : 0.06);
    this.lastTimeMs = nowMs;

    try {
      this.frameHandler?.({ dt, rawDt, nowMs, idleClock: nowMs * 0.001 });
    } catch (err) {
      // A bug in one system must not freeze the whole canvas; report the first few and carry on.
      if (this.errorCount < 5) {
        this.errorCount += 1;
        console.error('[SceneManager] frame handler error', err);
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.afterDraw(this.tick);
  };

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    if (this.timeoutId !== null) window.clearTimeout(this.timeoutId);
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
    this.textures.dispose();
    this.envTarget.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
