/**
 * LeaderboardBoard: a live scoreboard drawn on a canvas texture and hung on the wall of the exam hall,
 * so students see rankings inside the 3D room (the same data also feeds the HUD panel in React).
 */
import * as THREE from 'three';
import type { LeaderboardEntry } from '../../multiplayer/protocol';

const W = 1024;
const H = 640;
export const BOARD_ROWS = 8;

export function topEntries(entries: LeaderboardEntry[], n = BOARD_ROWS): LeaderboardEntry[] {
  return [...entries].sort((a, b) => a.rank - b.rank || a.submittedAtMs - b.submittedAtMs).slice(0, n);
}

const fit = (ctx: CanvasRenderingContext2D, text: string, maxW: number): string => {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t}…`;
};

export class LeaderboardBoard {
  readonly mesh: THREE.Mesh;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly texture: THREE.CanvasTexture;

  constructor(width = 3.2) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, width * (H / W)),
      new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false })
    );
    this.mesh.name = 'LeaderboardBoard';
    this.setEntries([]);
  }

  setEntries(entries: LeaderboardEntry[]): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1b2a3d');
    g.addColorStop(1, '#0b1320');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#d4a853';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, W - 12, H - 12);

    ctx.fillStyle = '#f5d98b';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAPAN PERINGKAT', W / 2, 82);
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillStyle = '#9fb3c8';
    ctx.fillText('Quest 30% · HOTS 60% · Kecepatan 10%', W / 2, 120);

    const rows = topEntries(entries);
    ctx.textAlign = 'left';
    if (rows.length === 0) {
      ctx.fillStyle = '#9fb3c8';
      ctx.font = 'italic 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Menunggu jawaban pertama…', W / 2, H / 2 + 40);
    }
    rows.forEach((e, i) => {
      const y = 150 + i * 56;
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.fillRect(30, y - 8, W - 60, 52);
      }
      const medal = e.rank === 1 ? '#fbbf24' : e.rank === 2 ? '#cbd5e1' : e.rank === 3 ? '#d08a4b' : '#7b8da3';
      ctx.fillStyle = medal;
      ctx.font = 'bold 36px system-ui, sans-serif';
      ctx.fillText(String(e.rank), 56, y + 30);
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '34px system-ui, sans-serif';
      ctx.fillText(fit(ctx, e.name, 520), 120, y + 30);
      ctx.fillStyle = '#9fb3c8';
      ctx.font = '26px system-ui, sans-serif';
      ctx.fillText(`Q${e.quest} H${e.hots} K${e.speed}`, 660, y + 28);
      ctx.fillStyle = '#5eead4';
      ctx.font = 'bold 38px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(e.total), W - 56, y + 30);
      ctx.textAlign = 'left';
    });
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
