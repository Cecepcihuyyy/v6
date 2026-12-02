import type { DistrictId } from '../types/game';

export const MAP_WIDTH = 48;
export const MAP_HEIGHT = 36;
export const TILE_SIZE = 48;

export enum TileType {
  SandRoad = 0,
  MosaicPlaza = 1,
  MudbrickWall = 2,
  TurquoiseRoof = 3,
  TigrisWater = 4,
  PalmGarden = 5,
  StallOrShelf = 6,
  Bridge = 7,
}

export interface WorldRelicDef {
  id: string;
  title: string;
  district: DistrictId;
  x: number;
  y: number;
  objectiveId: string;
  unlockEncyclopediaId: string;
  xpReward: number;
  coinReward: number;
  summary: string;
}

export const WORLD_RELICS: WorldRelicDef[] = [
  {
    id: 'relic_dekrit_750',
    title: 'Gulungan Dekrit Kufah (750 M)',
    district: 'kota_baghdad',
    x: 20,
    y: 25,
    objectiveId: 'obj_ch1_relic',
    unlockEncyclopediaId: 'enc_abu_abbas',
    xpReward: 45,
    coinReward: 15,
    summary:
      'Salinan naskah pengangkatan Abu al-Abbas as-Saffah sebagai khalifah pertama Dinasti Abbasiyah pada 132 H / 750 M.',
  },
  {
    id: 'relic_manuskrip_hikmah',
    title: 'Astrolab & Manuskrip Terjemahan',
    district: 'baitul_hikmah',
    x: 43,
    y: 16,
    objectiveId: 'obj_ch3_relic',
    unlockEncyclopediaId: 'enc_baitul_hikmah',
    xpReward: 50,
    coinReward: 20,
    summary:
      'Instrumen astronomi kuningan dan naskah terjemahan ilmu pengetahuan dari masa Khalifah Al-Ma’mun di Baitul Hikmah.',
  },
  {
    id: 'relic_prasasti_istana',
    title: 'Prasasti Kota Bundar (762 M)',
    district: 'istana_khalifah',
    x: 18,
    y: 7,
    objectiveId: 'obj_side_relic_istana',
    unlockEncyclopediaId: 'enc_al_mamun',
    xpReward: 40,
    coinReward: 20,
    summary:
      'Prasasti perencanaan Madinah as-Salam oleh Khalifah Abu Ja’far al-Mansur pada 762 M.',
  },
  {
    id: 'relic_suftajah_pasar',
    title: 'Lembar Suftajah & Timbangan Dinar',
    district: 'pasar_baghdad',
    x: 7,
    y: 21,
    objectiveId: 'obj_side_relic_pasar',
    unlockEncyclopediaId: 'enc_perdagangan_baghdad',
    xpReward: 40,
    coinReward: 20,
    summary:
      'Catatan transaksi non-tunai (Suftajah) yang digunakan para saudagar Jalur Sutra di Pasar Baghdad.',
  },
];

export const DISTRICT_SPAWNS: Record<DistrictId, { x: number; y: number }> = {
  kota_baghdad: { x: 24, y: 19 },
  istana_khalifah: { x: 24, y: 10 },
  baitul_hikmah: { x: 34, y: 16 },
  pasar_baghdad: { x: 12, y: 16 },
  pusat_pendidikan: { x: 34, y: 26 },
};

export function generateBaghdadMap(): number[][] {
  const grid: number[][] = Array.from({ length: MAP_HEIGHT }, () =>
    Array(MAP_WIDTH).fill(TileType.SandRoad)
  );

  const fillRect = (x0: number, y0: number, w: number, h: number, tile: TileType) => {
    for (let y = y0; y < y0 + h; y += 1) {
      for (let x = x0; x < x0 + w; x += 1) {
        if (y >= 0 && y < MAP_HEIGHT && x >= 0 && x < MAP_WIDTH) {
          grid[y][x] = tile;
        }
      }
    }
  };

  // Outer city walls
  fillRect(0, 0, MAP_WIDTH, 1, TileType.MudbrickWall);
  fillRect(0, MAP_HEIGHT - 1, MAP_WIDTH, 1, TileType.MudbrickWall);
  fillRect(0, 0, 1, MAP_HEIGHT, TileType.MudbrickWall);
  fillRect(MAP_WIDTH - 1, 0, 1, MAP_HEIGHT, TileType.MudbrickWall);

  // Tigris River running on the far western/southwestern border with bridges
  fillRect(1, 27, 16, 4, TileType.TigrisWater);
  fillRect(7, 27, 3, 4, TileType.Bridge);

  // Central Kota Baghdad Mosaic Plaza (wide open area for spawn & Al-Ya'qubi)
  fillRect(19, 13, 10, 10, TileType.MosaicPlaza);
  // Main North-South & East-West avenues (at least 4 tiles wide)
  fillRect(22, 10, 4, 22, TileType.MosaicPlaza);
  fillRect(10, 15, 28, 3, TileType.MosaicPlaza);

  // District 2: Istana Khalifah (North Center)
  fillRect(15, 2, 18, 2, TileType.TurquoiseRoof);
  fillRect(15, 4, 3, 5, TileType.MudbrickWall);
  fillRect(30, 4, 3, 5, TileType.MudbrickWall);
  fillRect(18, 4, 12, 6, TileType.MosaicPlaza);
  // Palace throne dais at top
  fillRect(22, 4, 4, 2, TileType.TurquoiseRoof);
  // Decorative palms in palace courtyard
  grid[5][19] = TileType.PalmGarden;
  grid[5][28] = TileType.PalmGarden;

  // District 3: Baitul Hikmah (East)
  fillRect(34, 8, 12, 2, TileType.TurquoiseRoof);
  fillRect(45, 10, 2, 13, TileType.MudbrickWall);
  fillRect(34, 10, 11, 13, TileType.MosaicPlaza);
  // Bookshelves & scholar desks inside Baitul Hikmah (with generous 3-tile walkways)
  grid[11][36] = TileType.StallOrShelf;
  grid[11][37] = TileType.StallOrShelf;
  grid[11][41] = TileType.StallOrShelf;
  grid[11][42] = TileType.StallOrShelf;
  grid[16][38] = TileType.StallOrShelf;
  grid[20][36] = TileType.StallOrShelf;
  grid[20][41] = TileType.StallOrShelf;

  // District 4: Pasar Baghdad (West)
  fillRect(3, 10, 11, 13, TileType.SandRoad);
  fillRect(5, 11, 8, 2, TileType.MudbrickWall);
  // Colorful market stalls
  grid[13][5] = TileType.StallOrShelf;
  grid[13][6] = TileType.StallOrShelf;
  grid[13][10] = TileType.StallOrShelf;
  grid[13][11] = TileType.StallOrShelf;
  grid[19][5] = TileType.StallOrShelf;
  grid[19][6] = TileType.StallOrShelf;
  grid[19][10] = TileType.StallOrShelf;
  grid[19][11] = TileType.StallOrShelf;
  grid[16][4] = TileType.PalmGarden;

  // District 5: Pusat Pendidikan & Balai Arsip (South-East)
  fillRect(30, 24, 14, 9, TileType.MosaicPlaza);
  fillRect(31, 31, 12, 2, TileType.TurquoiseRoof);
  grid[25][31] = TileType.PalmGarden;
  grid[25][42] = TileType.PalmGarden;
  grid[29][36] = TileType.StallOrShelf;

  // Town houses & palm trees framing Kota Baghdad (preserving wide paths)
  fillRect(15, 25, 3, 2, TileType.MudbrickWall);
  fillRect(28, 25, 2, 2, TileType.MudbrickWall);
  grid[14][18] = TileType.PalmGarden;
  grid[14][29] = TileType.PalmGarden;
  grid[22][18] = TileType.PalmGarden;
  grid[22][29] = TileType.PalmGarden;
  grid[27][23] = TileType.PalmGarden;

  return grid;
}

export function isSolidTile(tile: TileType): boolean {
  return (
    tile === TileType.MudbrickWall ||
    tile === TileType.TurquoiseRoof ||
    tile === TileType.TigrisWater ||
    tile === TileType.PalmGarden ||
    tile === TileType.StallOrShelf
  );
}
