import * as THREE from 'three';
import type { DistrictId } from '../types/game';
import type { ProceduralTextureSet } from './textures3d';
import {
  type AabbCollider3D,
  tileToWorld3d,
  WORLD_BUILDINGS_3D,
} from './worldLayout3d';

export interface InteriorFurnitureCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BuildingInteriorDef {
  buildingId: string;
  displayName: string;
  district: DistrictId;
  theme: 'palace' | 'library' | 'madrasah' | 'inn' | 'cottage';
  roomWidth: number;
  roomDepth: number;
  roomHeight: number;
  spawnX: number;
  spawnZ: number;
  exitDoorX: number;
  exitDoorZ: number;
  colliders: InteriorFurnitureCollider[];
}

export interface BuildingDoorPortal3D {
  buildingId: string;
  displayName: string;
  district: DistrictId;
  doorX: number;
  doorZ: number;
  outsideFacingYaw: number;
}

export const ENTERABLE_INTERIORS_3D: BuildingInteriorDef[] = [
  {
    buildingId: 'istana_main_hall',
    displayName: 'Istana Khalifah (Ruang Singgasana)',
    district: 'istana_khalifah',
    theme: 'palace',
    roomWidth: 16,
    roomDepth: 12,
    roomHeight: 5.6,
    spawnX: 0,
    spawnZ: 3.3,
    exitDoorX: 0,
    exitDoorZ: 5.35,
    colliders: [
      { id: 'throne_dais', minX: -2.3, maxX: 2.3, minZ: -5.6, maxZ: -3.1 },
      { id: 'diwan_desk', minX: -5.8, maxX: -4.0, minZ: -1.9, maxZ: 0.9 },
      { id: 'palace_shelf_e', minX: 4.6, maxX: 7.4, minZ: -5.6, maxZ: -4.4 },
      { id: 'pillar_nw', minX: -5.6, maxX: -4.7, minZ: -3.2, maxZ: -2.3 },
      { id: 'pillar_ne', minX: 4.7, maxX: 5.6, minZ: -3.2, maxZ: -2.3 },
      { id: 'pillar_sw', minX: -5.6, maxX: -4.7, minZ: 2.1, maxZ: 3.0 },
      { id: 'pillar_se', minX: 4.7, maxX: 5.6, minZ: 2.1, maxZ: 3.0 },
    ],
  },
  {
    buildingId: 'baitul_hikmah_hall',
    displayName: 'Perpustakaan Baitul Hikmah',
    district: 'baitul_hikmah',
    theme: 'library',
    roomWidth: 15,
    roomDepth: 12,
    roomHeight: 5.4,
    spawnX: 0,
    spawnZ: 3.3,
    exitDoorX: 0,
    exitDoorZ: 5.35,
    colliders: [
      { id: 'bh_shelf_nw', minX: -5.9, maxX: -1.9, minZ: -5.6, maxZ: -4.3 },
      { id: 'bh_shelf_ne', minX: 1.9, maxX: 5.9, minZ: -5.6, maxZ: -4.3 },
      { id: 'bh_shelf_w', minX: -7.1, maxX: -5.7, minZ: -2.3, maxZ: 2.3 },
      { id: 'bh_shelf_e', minX: 5.7, maxX: 7.1, minZ: -2.3, maxZ: 2.3 },
      { id: 'bh_table_trans', minX: -3.1, maxX: -1.2, minZ: -2.4, maxZ: -0.6 },
      { id: 'bh_table_astro', minX: 1.0, maxX: 2.5, minZ: -2.1, maxZ: -0.1 },
    ],
  },
  {
    buildingId: 'madrasah_main',
    displayName: 'Madrasah Nizamiyah (Ruang Belajar)',
    district: 'pusat_pendidikan',
    theme: 'madrasah',
    roomWidth: 14,
    roomDepth: 11,
    roomHeight: 5.0,
    spawnX: 0,
    spawnZ: 2.9,
    exitDoorX: 0,
    exitDoorZ: 4.85,
    colliders: [
      { id: 'madrasah_mimbar', minX: -1.4, maxX: 1.4, minZ: -5.0, maxZ: -3.1 },
      { id: 'rehal_nw', minX: -4.2, maxX: -2.0, minZ: -2.1, maxZ: -0.9 },
      { id: 'rehal_ne', minX: 2.0, maxX: 4.2, minZ: -2.1, maxZ: -0.9 },
      { id: 'rehal_sw', minX: -4.2, maxX: -2.0, minZ: 1.6, maxZ: 2.8 },
      { id: 'rehal_se', minX: 2.0, maxX: 4.2, minZ: 1.6, maxZ: 2.8 },
    ],
  },
  {
    buildingId: 'pasar_north_inn',
    displayName: 'Rumah Singgah & Gudang Kafilah',
    district: 'pasar_baghdad',
    theme: 'inn',
    roomWidth: 12,
    roomDepth: 10,
    roomHeight: 4.6,
    spawnX: 0,
    spawnZ: 2.4,
    exitDoorX: 0,
    exitDoorZ: 4.35,
    colliders: [
      { id: 'inn_hearth', minX: -1.5, maxX: 1.5, minZ: -4.8, maxZ: -3.4 },
      { id: 'inn_ledger_table', minX: -4.5, maxX: -2.6, minZ: -2.2, maxZ: 0.2 },
      { id: 'inn_cargo_stack', minX: 2.5, maxX: 5.1, minZ: -2.7, maxZ: 1.2 },
    ],
  },
  {
    buildingId: 'baghdad_house_sw',
    displayName: 'Sanggar Kaligrafi & Rumah Warga',
    district: 'kota_baghdad',
    theme: 'cottage',
    roomWidth: 10,
    roomDepth: 9,
    roomHeight: 4.4,
    spawnX: 0,
    spawnZ: 1.9,
    exitDoorX: 0,
    exitDoorZ: 3.85,
    colliders: [
      { id: 'house_hearth', minX: -1.3, maxX: 1.3, minZ: -4.3, maxZ: -3.1 },
      { id: 'house_calligraphy_desk', minX: -3.9, maxX: -2.0, minZ: -1.7, maxZ: 0.3 },
      { id: 'house_divan_tea', minX: 2.0, maxX: 4.0, minZ: -1.7, maxZ: 0.4 },
    ],
  },
];

export function getInteriorByBuildingId(
  buildingId: string
): BuildingInteriorDef | undefined {
  return ENTERABLE_INTERIORS_3D.find((item) => item.buildingId === buildingId);
}

export function getEnterablePortals3d(): BuildingDoorPortal3D[] {
  const portals: BuildingDoorPortal3D[] = [];
  for (const interior of ENTERABLE_INTERIORS_3D) {
    const spec = WORLD_BUILDINGS_3D.find((b) => b.id === interior.buildingId);
    if (!spec) continue;
    const center = tileToWorld3d(spec.tileX, spec.tileY);
    const rotY = spec.rotationY ?? 0;
    const distFromCenter = spec.depth * 0.5 + 1.25;
    portals.push({
      buildingId: interior.buildingId,
      displayName: interior.displayName,
      district: interior.district,
      doorX: Number((center.x + Math.sin(rotY) * distFromCenter).toFixed(3)),
      doorZ: Number((center.z + Math.cos(rotY) * distFromCenter).toFixed(3)),
      outsideFacingYaw: rotY,
    });
  }
  return portals;
}

export function buildInteriorColliders3d(interior: BuildingInteriorDef): {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  colliders: AabbCollider3D[];
} {
  return {
    bounds: {
      minX: -interior.roomWidth * 0.5 + 0.35,
      maxX: interior.roomWidth * 0.5 - 0.35,
      minZ: -interior.roomDepth * 0.5 + 0.35,
      maxZ: interior.roomDepth * 0.5 - 0.35,
    },
    colliders: interior.colliders.map((c) => ({ ...c })),
  };
}

/**
 * Glowing doorway threshold pads on enterable buildings so players visually recognize doors
 */
export function createOutdoorPortalMarkers3D(): {
  group: THREE.Group;
  rings: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const rings: THREE.Mesh[] = [];
  const portals = getEnterablePortals3d();

  const padMat = new THREE.MeshBasicMaterial({
    color: 0x14b8a6,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.85,
  });

  for (const p of portals) {
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.95, 16), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(p.doorX, 0.06, p.doorZ);
    group.add(pad);

    const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 0.98, 16), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.doorX, 0.068, p.doorZ);
    group.add(ring);
    rings.push(ring);
  }

  return { group, rings };
}

/**
 * Tailored 3D Building Interior Room Builder
 * Builds floor, rugs, plaster/timber walls, ceiling beams, exit portal & era-matched furniture.
 */
export function createBuildingInteriorGroup(
  interior: BuildingInteriorDef,
  textures: ProceduralTextureSet
): {
  group: THREE.Group;
  exitRing: THREE.Mesh;
} {
  const group = new THREE.Group();
  const W = interior.roomWidth;
  const D = interior.roomDepth;
  const H = interior.roomHeight;

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneFoundation,
    color: 0xffffff,
    roughness: 0.9,
    flatShading: true,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.timberWall,
    color: 0xffffff,
    roughness: 0.85,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a21,
    roughness: 0.8,
    flatShading: true,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2516,
    roughness: 0.84,
    flatShading: true,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6b64c,
    roughness: 0.3,
    metalness: 0.68,
    flatShading: true,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xf4ead5,
    roughness: 0.85,
    flatShading: true,
  });
  const tealMat = new THREE.MeshStandardMaterial({
    color: 0x16697a,
    roughness: 0.72,
    flatShading: true,
  });
  const burgundyMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.85,
    flatShading: true,
  });
  const glowAmberMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  // 1. Floor
  const floorTex =
    interior.theme === 'palace' || interior.theme === 'library'
      ? textures.courtyardPlaza
      : textures.classroomFloor;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      color: 0xffffff,
      roughness: 0.82,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // 2. Room Walls (North, West, East, South — front camera views cleanly from above/south)
  const northWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.35), wallMat);
  northWall.position.set(0, H / 2, -D / 2);
  northWall.receiveShadow = true;
  group.add(northWall);

  const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, H, D), wallMat);
  westWall.position.set(-W / 2, H / 2, 0);
  westWall.receiveShadow = true;
  group.add(westWall);

  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, H, D), wallMat);
  eastWall.position.set(W / 2, H / 2, 0);
  eastWall.receiveShadow = true;
  group.add(eastWall);

  // Lower south wall border with open doorway arch frame at center so camera stays unobstructed
  const southSegmentW = (W - 2.6) / 2;
  [-1, 1].forEach((side) => {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(southSegmentW, 1.35, 0.25),
      stoneMat
    );
    seg.position.set(side * (1.3 + southSegmentW / 2), 0.675, D / 2);
    group.add(seg);
  });

  // 3. Overhead Timber Ceiling Beams + Glowing Wall Lanterns
  for (let bz = -D / 2 + 2; bz <= D / 2 - 2; bz += 2.6) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W, 0.22, 0.24), darkWoodMat);
    beam.position.set(0, H - 0.15, bz);
    group.add(beam);
  }
  [-W / 2 + 0.3, W / 2 - 0.3].forEach((lx) => {
    [-2.0, 1.8].forEach((lz) => {
      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.22), glowAmberMat);
      lantern.position.set(lx, 2.7, lz);
      group.add(lantern);
    });
  });

  // 4. Exit Double Doorway & Glowing Threshold Mat at South Center
  const doorGroup = new THREE.Group();
  doorGroup.position.set(0, 0, D / 2 - 0.08);
  [-0.82, 0.82].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.26, H - 0.2, 0.3), darkWoodMat);
    pillar.position.set(px, (H - 0.2) / 2, 0);
    doorGroup.add(pillar);
  });
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.26, 0.34), goldMat);
  lintel.position.set(0, H - 0.22, 0);
  doorGroup.add(lintel);
  group.add(doorGroup);

  const exitPad = new THREE.Mesh(
    new THREE.CircleGeometry(0.9, 18),
    new THREE.MeshBasicMaterial({
      color: 0x14b8a6,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  exitPad.rotation.x = -Math.PI / 2;
  exitPad.position.set(interior.exitDoorX, 0.025, interior.exitDoorZ);
  group.add(exitPad);

  const exitRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.92, 18),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  );
  exitRing.rotation.x = -Math.PI / 2;
  exitRing.position.set(interior.exitDoorX, 0.032, interior.exitDoorZ);
  group.add(exitRing);

  // ---------------------------------------------------------
  // 5. TAILORED INTERIOR FURNISHINGS BY BUILDING THEME
  // ---------------------------------------------------------
  if (interior.theme === 'palace') {
    // Royal Burgundy & Gold Carpet Runner
    const runner = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.03, D - 2.6), burgundyMat);
    runner.position.set(0, 0.018, 0.4);
    group.add(runner);

    const runnerBorder = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.024, D - 2.3), goldMat);
    runnerBorder.position.set(0, 0.013, 0.4);
    group.add(runnerBorder);

    // Stepped Golden Caliph Throne Dais at North Wall
    const dais1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.25, 2.3), stoneMat);
    dais1.position.set(0, 0.125, -4.35);
    const dais2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 1.6), burgundyMat);
    dais2.position.set(0, 0.37, -4.5);
    const throneSeat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 1.0), goldMat);
    throneSeat.position.set(0, 0.72, -4.65);
    const throneBack = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.9, 0.25), goldMat);
    throneBack.position.set(0, 1.65, -5.05);
    const throneArch = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 0.3, 8, 1, false, 0, Math.PI),
      tealMat
    );
    throneArch.rotation.z = Math.PI / 2;
    throneArch.rotation.y = Math.PI / 2;
    throneArch.position.set(0, 2.6, -5.0);
    group.add(dais1, dais2, throneSeat, throneBack, throneArch);

    // Flanking Brass Ember Braziers
    [-2.5, 2.5].forEach((bx) => {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.2, 0.75, 8), goldMat);
      bowl.position.set(bx, 0.38, -3.5);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), glowAmberMat);
      flame.position.set(bx, 0.92, -3.5);
      group.add(bowl, flame);
    });

    // 4 Marble Colonnade Pillars
    [
      [-5.15, -2.75],
      [5.15, -2.75],
      [-5.15, 2.55],
      [5.15, 2.55],
    ].forEach(([px, pz]) => {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, H - 0.3, 8),
        creamMat
      );
      col.position.set(px, (H - 0.3) / 2, pz);
      col.castShadow = true;
      const colBand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 8), goldMat);
      colBand.position.set(px, H - 0.45, pz);
      group.add(col, colBand);
    });

    // Diwan Administration Table (West) with scrolls & inkwell
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.82, 2.6), woodMat);
    desk.position.set(-4.9, 0.41, -0.5);
    desk.castShadow = true;
    const scroll1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 8), creamMat);
    scroll1.rotation.x = Math.PI / 2;
    scroll1.position.set(-4.8, 0.88, -0.9);
    const inkwell = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.14, 6), goldMat);
    inkwell.position.set(-4.7, 0.89, 0.1);
    group.add(desk, scroll1, inkwell);

    // Royal Archive Bookcase (North-East)
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.7, 0.75), darkWoodMat);
    shelf.position.set(6.0, 1.35, -5.0);
    group.add(shelf);
    [0.7, 1.4, 2.1].forEach((sy, idx) => {
      const bookRow = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.34, 0.42),
        idx % 2 === 0 ? tealMat : burgundyMat
      );
      bookRow.position.set(6.0, sy, -4.85);
      group.add(bookRow);
    });
  } else if (interior.theme === 'library') {
    // Baitul Hikmah Woven Teal Carpets
    const rug = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.03, 5.4), tealMat);
    rug.position.set(0, 0.018, -0.2);
    const rugBorder = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.022, 5.8), goldMat);
    rugBorder.position.set(0, 0.012, -0.2);
    group.add(rug, rugBorder);

    // Tall Multi-Shelf Manuscript Bookcases
    const buildBookshelf = (bx: number, bz: number, bw: number, bd: number, rotY = 0) => {
      const sGroup = new THREE.Group();
      sGroup.position.set(bx, 0, bz);
      sGroup.rotation.y = rotY;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(bw, 2.85, bd), darkWoodMat);
      frame.position.y = 1.425;
      frame.castShadow = true;
      sGroup.add(frame);

      const rowColors = [0x14b8a6, 0xd97706, 0x991b1b, 0x1e40af];
      [0.65, 1.35, 2.05].forEach((ry, i) => {
        const books = new THREE.Mesh(
          new THREE.BoxGeometry(bw * 0.86, 0.36, bd * 0.65),
          new THREE.MeshStandardMaterial({ color: rowColors[i % rowColors.length], roughness: 0.75 })
        );
        books.position.set(0, ry, bd * 0.22);
        sGroup.add(books);
      });
      group.add(sGroup);
    };

    buildBookshelf(-3.9, -4.95, 3.8, 0.85, 0);
    buildBookshelf(3.9, -4.95, 3.8, 0.85, 0);
    buildBookshelf(-6.4, 0, 4.2, 0.85, Math.PI / 2);
    buildBookshelf(6.4, 0, 4.2, 0.85, -Math.PI / 2);

    // Translation Table (West) with open parchment & inkpot
    const tTable = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.78, 1.7), woodMat);
    tTable.position.set(-2.15, 0.39, -1.5);
    const parchment = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.52), creamMat);
    parchment.position.set(-2.15, 0.8, -1.5);
    group.add(tTable, parchment);

    // Astronomy & Alchemy Table (East) with Brass Armillary Sphere & Glass Flasks
    const aTable = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.78, 1.9), woodMat);
    aTable.position.set(1.75, 0.39, -1.1);
    const armRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 16), goldMat);
    armRing1.position.set(1.75, 1.12, -1.35);
    const armRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 6, 16), goldMat);
    armRing2.rotation.y = Math.PI / 2;
    armRing2.position.set(1.75, 1.12, -1.35);
    const flask = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.36, 7),
      new THREE.MeshStandardMaterial({ color: 0x5eead4, roughness: 0.2, metalness: 0.1 })
    );
    flask.position.set(1.75, 0.96, -0.55);
    group.add(aTable, armRing1, armRing2, flask);
  } else if (interior.theme === 'madrasah') {
    // Central Study Rug
    const rug = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.03, 6.4), tealMat);
    rug.position.set(0, 0.018, 0.2);
    group.add(rug);

    // Teacher's Mimbar / Podium & Calligraphy Board on North Wall
    const mimbar = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.32, 1.6), woodMat);
    mimbar.position.set(0, 0.16, -4.0);
    const podium = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.7), darkWoodMat);
    podium.position.set(0, 0.72, -3.7);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 2.0, 0.14),
      new THREE.MeshStandardMaterial({ map: textures.chalkboard, color: 0xffffff, roughness: 0.8 })
    );
    board.position.set(0, 2.55, -5.28);
    group.add(mimbar, podium, board);

    // 4 Low Student Rehal Study Desks + Cushions
    [
      [-3.1, -1.5],
      [3.1, -1.5],
      [-3.1, 2.2],
      [3.1, 2.2],
    ].forEach(([dx, dz]) => {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.56, 1.0), woodMat);
      desk.position.set(dx, 0.28, dz);
      desk.castShadow = true;
      const openBook = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.34), creamMat);
      openBook.position.set(dx - 0.35, 0.59, dz);
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.65), burgundyMat);
      cushion.position.set(dx, 0.07, dz + 0.75);
      group.add(desk, openBook, cushion);
    });
  } else if (interior.theme === 'inn') {
    // Cozy Caravanserai Rug
    const rug = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.03, 4.6), burgundyMat);
    rug.position.set(0, 0.018, 0.2);
    group.add(rug);

    // Stone Hearth & Glowing Fireplace on North Wall
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 1.1), stoneMat);
    hearth.position.set(0, 1.2, -4.2);
    const fireGlow = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 0.45), glowAmberMat);
    fireGlow.position.set(0, 0.48, -3.78);
    group.add(hearth, fireGlow);

    // Merchant Ledger Table (West) with bowls & balance scale
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.84, 2.2), woodMat);
    table.position.set(-3.55, 0.42, -1.0);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.14, 0.18, 7), goldMat);
    bowl.position.set(-3.55, 0.92, -1.4);
    group.add(table, bowl);

    // Stacked Silk Bolts, Spice Crates & Oil Barrels (East)
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.2), woodMat);
    crate1.position.set(3.8, 0.5, -1.8);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.05, 8), darkWoodMat);
    barrel.position.set(3.6, 0.525, 0.2);
    const silkBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.1, 8), tealMat);
    silkBolt.rotation.z = Math.PI / 2;
    silkBolt.position.set(3.8, 1.18, -1.8);
    group.add(crate1, barrel, silkBolt);
  } else {
    // Baghdad Cottage & Calligraphy Studio
    const rug = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.03, 4.2), tealMat);
    rug.position.set(0, 0.018, 0.2);
    group.add(rug);

    // Stone Hearth
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.1, 0.95), stoneMat);
    hearth.position.set(0, 1.05, -3.8);
    const fire = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.38), glowAmberMat);
    fire.position.set(0, 0.42, -3.45);
    group.add(hearth, fire);

    // Khattat Calligraphy Desk (West) + Hanging Framed Plaque
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.78, 1.7), woodMat);
    desk.position.set(-2.95, 0.39, -0.7);
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.5), creamMat);
    paper.position.set(-2.95, 0.8, -0.7);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 1.4), goldMat);
    plaque.position.set(-4.78, 2.2, -0.7);
    group.add(desk, paper, plaque);

    // Cushioned Divan & Tea Table (East)
    const divan = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.52, 1.8), burgundyMat);
    divan.position.set(3.0, 0.26, -0.65);
    const teapot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.3, 7), goldMat);
    teapot.position.set(2.9, 0.68, -0.65);
    group.add(divan, teapot);
  }

  return { group, exitRing };
}
