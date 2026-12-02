#!/usr/bin/env node
/**
 * Copies three.js' Draco decoder (JS + WASM) into public/draco/ so the game can decode compressed
 * GLBs without a CDN (works on an offline school network). Runs automatically before `dev` / `build`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = path.join(root, 'node_modules/three/examples/jsm/libs/draco/gltf');
const to = path.join(root, 'public/draco');

if (!fs.existsSync(from)) {
  console.warn('[draco] three is not installed yet (run `npm install`); skipping decoder copy.');
  process.exit(0);
}
fs.mkdirSync(to, { recursive: true });
let n = 0;
for (const f of fs.readdirSync(from)) {
  if (/^draco_.*\.(js|wasm)$/.test(f)) {
    fs.copyFileSync(path.join(from, f), path.join(to, f));
    n += 1;
  }
}
console.log(`[draco] copied ${n} decoder file(s) to public/draco/`);
