/**
 * Minimal, dependency-free Wavefront OBJ/MTL parser for the Abbasiyah production pack.
 *
 * The pack ships "procedural Abbasiyah environment mesh" files: plain `v`, `usemtl`, `f`
 * records (quads/ngons) plus MTL files that only carry `Kd`. Parsing them ourselves keeps the
 * game independent from loader versions, lets us convert Z-up (Blender style) models to Y-up
 * once at load time and gives flat-shaded normals that suit the low-poly style.
 */

export type UpAxis = 'y' | 'z';

export interface ParsedMaterial {
  /** 0xRRGGBB (sRGB) */
  color: number;
  shininess: number;
  opacity: number;
}

export interface ParsedGroup {
  material: string;
  /** Non-indexed triangle positions (x,y,z ...), already converted to Y-up. */
  positions: number[];
  /** Flat per-triangle normals, same length as positions. */
  normals: number[];
}

export interface ParsedObj {
  name: string;
  groups: ParsedGroup[];
  materials: Record<string, ParsedMaterial>;
  bounds: { min: [number, number, number]; max: [number, number, number] };
  triangleCount: number;
}

const FALLBACK_MATERIAL: ParsedMaterial = { color: 0xb8a88a, shininess: 16, opacity: 1 };

export function parseMtl(text: string): Record<string, ParsedMaterial> {
  const result: Record<string, ParsedMaterial> = {};
  let current: ParsedMaterial | null = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(/\s+/);
    const key = parts[0];
    if (key === 'newmtl') {
      current = { ...FALLBACK_MATERIAL };
      result[parts.slice(1).join(' ')] = current;
    } else if (current && key === 'Kd' && parts.length >= 4) {
      const r = Math.round(Math.min(1, Math.max(0, parseFloat(parts[1]))) * 255);
      const g = Math.round(Math.min(1, Math.max(0, parseFloat(parts[2]))) * 255);
      const b = Math.round(Math.min(1, Math.max(0, parseFloat(parts[3]))) * 255);
      current.color = (r << 16) | (g << 8) | b;
    } else if (current && key === 'Ns' && parts.length >= 2) {
      current.shininess = parseFloat(parts[1]) || 16;
    } else if (current && key === 'd' && parts.length >= 2) {
      const d = parseFloat(parts[1]);
      current.opacity = Number.isFinite(d) ? Math.min(1, Math.max(0, d)) : 1;
    }
  }
  return result;
}

function convertUp(v: [number, number, number], up: UpAxis): [number, number, number] {
  // Z-up -> Y-up is a pure rotation about X by -90 deg: (x, y, z) -> (x, z, -y).
  return up === 'z' ? [v[0], v[2], -v[1]] : v;
}

export function parseObj(
  objText: string,
  mtlText: string | null,
  upAxis: UpAxis = 'y',
  name = 'obj'
): ParsedObj {
  const materials = mtlText ? parseMtl(mtlText) : {};
  const vertices: Array<[number, number, number]> = [];
  const groupMap = new Map<string, ParsedGroup>();
  let currentMaterial = 'default';
  let triangleCount = 0;
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];

  const getGroup = (mat: string): ParsedGroup => {
    let g = groupMap.get(mat);
    if (!g) {
      g = { material: mat, positions: [], normals: [] };
      groupMap.set(mat, g);
    }
    return g;
  };

  for (const rawLine of objText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(/\s+/);
    const key = parts[0];

    if (key === 'v') {
      vertices.push(
        convertUp([parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3])], upAxis)
      );
    } else if (key === 'usemtl') {
      currentMaterial = parts.slice(1).join(' ') || 'default';
    } else if (key === 'f') {
      const idx: number[] = [];
      for (let i = 1; i < parts.length; i += 1) {
        const raw = parseInt(parts[i].split('/')[0], 10);
        if (!Number.isFinite(raw) || raw === 0) continue;
        idx.push(raw > 0 ? raw - 1 : vertices.length + raw);
      }
      if (idx.length < 3) continue;
      const group = getGroup(currentMaterial);
      for (let i = 1; i < idx.length - 1; i += 1) {
        const a = vertices[idx[0]];
        const b = vertices[idx[i]];
        const c = vertices[idx[i + 1]];
        if (!a || !b || !c) continue;
        const ux = b[0] - a[0];
        const uy = b[1] - a[1];
        const uz = b[2] - a[2];
        const vx = c[0] - a[0];
        const vy = c[1] - a[1];
        const vz = c[2] - a[2];
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz);
        if (len < 1e-9) continue; // degenerate triangle
        nx /= len;
        ny /= len;
        nz /= len;
        for (const p of [a, b, c]) {
          group.positions.push(p[0], p[1], p[2]);
          group.normals.push(nx, ny, nz);
          for (let k = 0; k < 3; k += 1) {
            if (p[k] < min[k]) min[k] = p[k];
            if (p[k] > max[k]) max[k] = p[k];
          }
        }
        triangleCount += 1;
      }
    }
  }

  const groups = Array.from(groupMap.values()).filter((g) => g.positions.length > 0);
  for (const g of groups) {
    if (!materials[g.material]) materials[g.material] = { ...FALLBACK_MATERIAL };
  }

  if (triangleCount === 0) {
    min[0] = min[1] = min[2] = 0;
    max[0] = max[1] = max[2] = 0;
  }

  return { name, groups, materials, bounds: { min, max }, triangleCount };
}
