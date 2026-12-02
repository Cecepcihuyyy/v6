#!/usr/bin/env tsx
/**
 * OBJ + MTL  ->  GLB (optionally Draco compressed) for the Abbasiyah 3D world pack.
 *
 *   npm run models:build                 # all models, Draco compressed
 *   npm run models:build -- --no-draco   # plain GLB (no extra dependencies needed)
 *   npm run models:build -- --only Palm_Tree,Street_Lantern
 *
 * Options
 *   --src <dir>    source folder with .obj/.mtl (default tools/source-models/abbasiyah)
 *   --out <dir>    output folder for .glb       (default public/assets/abbasiyah/models)
 *   --no-draco     skip Draco compression
 *   --only a,b     convert only these model names
 *
 * The converter bakes the Z-up -> Y-up rotation, grounds every model at y = 0, welds vertices and
 * keeps material names, so the game can load the result with a plain GLTFLoader + DRACOLoader.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDracoCompressor, type GlbCompressor } from './lib/dracoCompress.ts';
import { parsedObjToGlb } from './lib/glbWriter.ts';
import { readGlb, isDracoCompressed } from './lib/glbReader.ts';
import { parseObj } from './lib/objParser.ts';
import { resolveUpAxis } from './lib/upAxis.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

interface Args {
  src: string;
  out: string;
  draco: boolean;
  only: Set<string> | null;
}

function parseArgs(argv: string[]): Args {
  const args: Args = {
    src: path.join(ROOT, 'tools/source-models/abbasiyah'),
    out: path.join(ROOT, 'public/assets/abbasiyah/models'),
    draco: true,
    only: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--no-draco') args.draco = false;
    else if (a === '--src') args.src = path.resolve(argv[++i]);
    else if (a === '--out') args.out = path.resolve(argv[++i]);
    else if (a === '--only') args.only = new Set(argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    else if (a === '-h' || a === '--help') {
      console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
      process.exit(0);
    } else {
      console.error(`Unknown option: ${a}`);
      process.exit(2);
    }
  }
  return args;
}

const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;

export async function convertAll(args: Args): Promise<void> {
  if (!fs.existsSync(args.src)) throw new Error(`Source folder not found: ${args.src}`);
  fs.mkdirSync(args.out, { recursive: true });

  const names = fs
    .readdirSync(args.src)
    .filter((f) => f.toLowerCase().endsWith('.obj'))
    .map((f) => f.slice(0, -4))
    .filter((n) => !args.only || args.only.has(n))
    .sort();
  if (names.length === 0) throw new Error('No .obj files to convert.');

  let compress: GlbCompressor | null = null;
  if (args.draco) compress = await createDracoCompressor();

  let totalIn = 0;
  let totalOut = 0;
  console.log(`Converting ${names.length} model(s) -> ${path.relative(ROOT, args.out)} ${args.draco ? '(Draco)' : '(no Draco)'}`);
  console.log('name'.padEnd(34) + 'up  tris   obj+mtl      glb');

  for (const name of names) {
    const objPath = path.join(args.src, `${name}.obj`);
    const mtlPath = path.join(args.src, `${name}.mtl`);
    const objText = fs.readFileSync(objPath, 'utf8');
    const mtlText = fs.existsSync(mtlPath) ? fs.readFileSync(mtlPath, 'utf8') : null;

    const raw = parseObj(objText, mtlText, 'y', name);
    const up = resolveUpAxis(name, raw.bounds);
    const parsed = up === 'y' ? raw : parseObj(objText, mtlText, up, name);
    if (parsed.triangleCount === 0) {
      console.warn(`  ! ${name}: no triangles, skipped`);
      continue;
    }

    let glb = parsedObjToGlb(parsed);
    if (compress) glb = await compress(glb);
    readGlb(glb); // sanity: re-read what we are about to write
    fs.writeFileSync(path.join(args.out, `${name}.glb`), glb);

    const inBytes = Buffer.byteLength(objText) + (mtlText ? Buffer.byteLength(mtlText) : 0);
    totalIn += inBytes;
    totalOut += glb.byteLength;
    console.log(
      name.padEnd(34) +
        `${up}  ${String(parsed.triangleCount).padStart(4)}  ${kb(inBytes).padStart(9)}  ${kb(glb.byteLength).padStart(8)}`
    );
  }
  console.log('-'.repeat(70));
  console.log(`total`.padEnd(43) + `${kb(totalIn).padStart(9)}  ${kb(totalOut).padStart(8)}`);
  if (args.draco && compress) {
    const sample = readGlb(fs.readFileSync(path.join(args.out, `${names[0]}.glb`)));
    if (!isDracoCompressed(sample)) console.warn('! Draco extension not found in output - check the compressor.');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  convertAll(parseArgs(process.argv.slice(2))).catch((err) => {
    console.error(String(err instanceof Error ? err.message : err));
    process.exit(1);
  });
}
