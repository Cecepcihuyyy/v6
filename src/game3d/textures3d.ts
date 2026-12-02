import * as THREE from 'three';

export interface ProceduralTextureSet {
  tealShingle: THREE.CanvasTexture;
  timberWall: THREE.CanvasTexture;
  stoneFoundation: THREE.CanvasTexture;
  sandRoad: THREE.CanvasTexture;
  cobbleRoad: THREE.CanvasTexture;
  courtyardPlaza: THREE.CanvasTexture;
  chalkboard: THREE.CanvasTexture;
  classroomFloor: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(4, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy = 4): ProceduralTextureSet {
  // 1. Rich Teal-Blue Shingled Roof Texture (layered bevel highlights matching Medieval Pack-01/02)
  const [roofCanvas, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#154F5E';
  rCtx.fillRect(0, 0, 256, 256);
  const shades = ['#247B90', '#1B6172', '#2D8FA4', '#185463', '#36A0B5', '#216F83'];
  const rows = 8;
  const cols = 8;
  const tileW = 256 / cols;
  const tileH = 256 / rows;
  for (let row = 0; row < rows; row += 1) {
    const offsetX = row % 2 === 1 ? tileW * 0.5 : 0;
    for (let col = -1; col <= cols; col += 1) {
      const x = col * tileW + offsetX;
      const y = row * tileH;
      const shade = shades[(row * 5 + col + 11) % shades.length];
      rCtx.fillStyle = shade;
      rCtx.beginPath();
      rCtx.moveTo(x + 1.5, y + 1.5);
      rCtx.lineTo(x + tileW - 1.5, y + 1.5);
      rCtx.lineTo(x + tileW - 1.5, y + tileH * 0.72);
      rCtx.lineTo(x + tileW * 0.5, y + tileH - 1);
      rCtx.lineTo(x + 1.5, y + tileH * 0.72);
      rCtx.closePath();
      rCtx.fill();

      // Top sunlight highlight edge
      rCtx.strokeStyle = 'rgba(186, 230, 253, 0.25)';
      rCtx.lineWidth = 1.5;
      rCtx.beginPath();
      rCtx.moveTo(x + 3, y + 3);
      rCtx.lineTo(x + tileW - 3, y + 3);
      rCtx.stroke();

      rCtx.strokeStyle = 'rgba(7, 25, 33, 0.52)';
      rCtx.lineWidth = 2;
      rCtx.stroke();
    }
  }
  const tealShingle = finalizeTexture(roofCanvas, 2, 2, maxAnisotropy);

  // 2. Warm Cream Plaster + Dark Timber Framing + Cross-Bracing + Shuttered Windows
  const [wallCanvas, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#F2E9D8';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i += 1) {
    const px = (i * 53) % 256;
    const py = (i * 97) % 256;
    wCtx.fillStyle = i % 2 === 0 ? 'rgba(205,188,158,0.25)' : 'rgba(255,252,246,0.38)';
    wCtx.fillRect(px, py, 3, 3);
  }
  // Timber beams with subtle wood grain edge
  wCtx.fillStyle = '#3C281A';
  wCtx.fillRect(0, 0, 14, 256);
  wCtx.fillRect(242, 0, 14, 256);
  wCtx.fillRect(121, 0, 14, 256);
  wCtx.fillRect(0, 0, 256, 14);
  wCtx.fillRect(0, 121, 256, 14);
  wCtx.fillRect(0, 242, 256, 14);

  wCtx.strokeStyle = '#3C281A';
  wCtx.lineWidth = 9;
  wCtx.beginPath();
  wCtx.moveTo(12, 134);
  wCtx.lineTo(122, 244);
  wCtx.moveTo(122, 134);
  wCtx.lineTo(12, 244);
  wCtx.moveTo(134, 134);
  wCtx.lineTo(244, 244);
  wCtx.moveTo(244, 134);
  wCtx.lineTo(134, 244);
  wCtx.stroke();

  const drawWindow = (wx: number, wy: number) => {
    // Timber shutters
    wCtx.fillStyle = '#583B26';
    wCtx.fillRect(wx - 11, wy, 10, 48);
    wCtx.fillRect(wx + 45, wy, 10, 48);
    // Frame & Warm Glow Glass
    wCtx.fillStyle = '#3A2618';
    wCtx.fillRect(wx - 3, wy - 3, 50, 54);
    wCtx.fillStyle = '#253142';
    wCtx.fillRect(wx, wy, 44, 48);
    wCtx.fillStyle = 'rgba(251, 191, 36, 0.25)';
    wCtx.fillRect(wx + 3, wy + 3, 38, 42);
    wCtx.fillStyle = '#6B4F38';
    wCtx.fillRect(wx + 20, wy, 4, 48);
    wCtx.fillRect(wx, wy + 22, 44, 4);
  };
  drawWindow(44, 40);
  drawWindow(168, 40);
  const timberWall = finalizeTexture(wallCanvas, 1, 1, maxAnisotropy);

  // 3. Detailed Stone Foundation Texture
  const [stoneCanvas, sCtx] = makeCanvas(256, 128);
  sCtx.fillStyle = '#4C4740';
  sCtx.fillRect(0, 0, 256, 128);
  const stoneColors = ['#6D675E', '#57524B', '#7B746A', '#625D55', '#736C62'];
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      const sx = c * 44 + (r % 2 === 1 ? -18 : 0);
      const sy = r * 32;
      sCtx.fillStyle = stoneColors[(r * 3 + c) % stoneColors.length];
      sCtx.fillRect(sx + 2, sy + 2, 40, 28);
      sCtx.fillStyle = 'rgba(255,255,255,0.08)';
      sCtx.fillRect(sx + 3, sy + 3, 38, 4);
    }
  }
  const stoneFoundation = finalizeTexture(stoneCanvas, 2, 1, maxAnisotropy);

  // 4. Sandy Desert Terrain Texture
  const [sandCanvas, sandCtx] = makeCanvas(256, 256);
  sandCtx.fillStyle = '#CA9B62';
  sandCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 820; i += 1) {
    const px = (i * 71) % 256;
    const py = (i * 113) % 256;
    sandCtx.fillStyle = i % 3 === 0 ? '#D6AA71' : i % 3 === 1 ? '#BC8C54' : '#B3824B';
    sandCtx.fillRect(px, py, 7, 3);
  }
  const sandRoad = finalizeTexture(sandCanvas, 18, 14, maxAnisotropy);

  // 5. Baghdad Cobble Avenue Road Texture (warm sandstone paving with dark mortar & center trim)
  const [cobbleCanvas, cCtx] = makeCanvas(256, 256);
  cCtx.fillStyle = '#A8895F';
  cCtx.fillRect(0, 0, 256, 256);
  const cobbleTones = ['#D2BA91', '#C8AE82', '#DFC9A3', '#BFA377'];
  for (let r = 0; r < 8; r += 1) {
    const offset = r % 2 === 1 ? 16 : 0;
    for (let c = -1; c < 8; c += 1) {
      const x = c * 36 + offset;
      const y = r * 32;
      cCtx.fillStyle = cobbleTones[(r * 7 + c + 8) % cobbleTones.length];
      cCtx.fillRect(x + 2, y + 2, 32, 28);
      cCtx.fillStyle = 'rgba(255,250,235,0.16)';
      cCtx.fillRect(x + 3, y + 3, 30, 3);
    }
  }
  const cobbleRoad = finalizeTexture(cobbleCanvas, 2, 10, maxAnisotropy);

  // 6. Baghdad Geometric Star Sandstone Plaza Texture
  const [plazaCanvas, pCtx] = makeCanvas(256, 256);
  pCtx.fillStyle = '#CDB48B';
  pCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const px = c * 64;
      const py = r * 64;
      pCtx.fillStyle = (r + c) % 2 === 0 ? '#E8D8B7' : '#D9C298';
      pCtx.fillRect(px + 2, py + 2, 60, 60);
      pCtx.strokeStyle = 'rgba(120, 92, 54, 0.35)';
      pCtx.lineWidth = 2;
      pCtx.strokeRect(px + 2, py + 2, 60, 60);

      // Subtle Abbasid octagonal teal diamond inlay
      pCtx.fillStyle = 'rgba(29, 107, 123, 0.32)';
      pCtx.beginPath();
      pCtx.moveTo(px + 32, py + 24);
      pCtx.lineTo(px + 40, py + 32);
      pCtx.lineTo(px + 32, py + 40);
      pCtx.lineTo(px + 24, py + 32);
      pCtx.closePath();
      pCtx.fill();
    }
  }
  const courtyardPlaza = finalizeTexture(plazaCanvas, 6, 6, maxAnisotropy);

  // 7. Classroom Chalkboard Texture
  const [boardCanvas, bCtx] = makeCanvas(512, 256);
  bCtx.fillStyle = '#1E402E';
  bCtx.fillRect(0, 0, 512, 256);
  bCtx.strokeStyle = '#6E4726';
  bCtx.lineWidth = 14;
  bCtx.strokeRect(7, 7, 498, 242);

  bCtx.fillStyle = '#F5F2E8';
  bCtx.font = 'bold 21px Georgia, serif';
  bCtx.textAlign = 'center';
  bCtx.fillText('SKI KELAS VIII · DINASTI ABBASIYAH', 256, 52);
  bCtx.textAlign = 'left';
  bCtx.strokeStyle = 'rgba(245, 242, 232, 0.45)';
  bCtx.lineWidth = 2;
  bCtx.beginPath();
  bCtx.moveTo(34, 68);
  bCtx.lineTo(478, 68);
  bCtx.stroke();

  bCtx.font = '19px sans-serif';
  bCtx.fillStyle = '#E6EFE7';
  bCtx.fillText('1. Berdirinya Abbasiyah (132 H / 750 M)', 38, 108);
  bCtx.fillText('2. Kota Bundar Baghdad & Baitul Hikmah', 38, 144);
  bCtx.fillText('3. Ilmuwan Muslim: Al-Khawarizmi, Ibnu Sina', 38, 180);
  bCtx.fillStyle = '#FDE68A';
  bCtx.fillText('4. Ibrah Kejayaan & Kemunduran (1258 M)', 38, 216);

  const chalkboard = finalizeTexture(boardCanvas, 1, 1, maxAnisotropy);

  // 8. Classroom Tiled Floor Texture
  const [floorCanvas, fCtx] = makeCanvas(256, 256);
  fCtx.fillStyle = '#E6DEC8';
  fCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      fCtx.fillStyle = (r + c) % 2 === 0 ? '#EFE7D4' : '#DFD5BD';
      fCtx.fillRect(c * 64 + 1, r * 64 + 1, 62, 62);
    }
  }
  const classroomFloor = finalizeTexture(floorCanvas, 5, 4, maxAnisotropy);

  // 9. Tigris & Fountain Water Ripple Texture
  const [waterCanvas, wtCtx] = makeCanvas(256, 256);
  wtCtx.fillStyle = '#1E7487';
  wtCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i += 1) {
    const x = (i * 47) % 256;
    const y = (i * 83) % 256;
    wtCtx.fillStyle = i % 2 === 0 ? 'rgba(94, 234, 212, 0.22)' : 'rgba(255, 255, 255, 0.14)';
    wtCtx.fillRect(x, y, 36, 4);
  }
  const waterRipple = finalizeTexture(waterCanvas, 4, 2, maxAnisotropy);

  return {
    tealShingle,
    timberWall,
    stoneFoundation,
    sandRoad,
    cobbleRoad,
    courtyardPlaza,
    chalkboard,
    classroomFloor,
    waterRipple,
    dispose: () => {
      tealShingle.dispose();
      timberWall.dispose();
      stoneFoundation.dispose();
      sandRoad.dispose();
      cobbleRoad.dispose();
      courtyardPlaza.dispose();
      chalkboard.dispose();
      classroomFloor.dispose();
      waterRipple.dispose();
    },
  };
}
