# The Golden Age: Jejak Peradaban Dinasti Abbasiyah (3D Edition)

Game edukasi open-world RPG 3D + Visual Novel Dialogue untuk mata pelajaran **Sejarah Kebudayaan Islam (SKI) MTs Kelas VIII**, materi Dinasti Abbasiyah (750 M – 1258 M).

## Arsitektur Engine (Three.js + React + TypeScript)
Game berjalan sepenuhnya di browser dengan **Three.js (WebGL 3D)**. Renderer 2D lama (Phaser) dan skrip pendamping Unity sudah dihapus dari proyek.

```
src/
  shared/            logika murni tanpa renderer (rules.ts, worldMapData.ts) + tesnya
  game3d/
    ThreeGameCanvas.tsx   wrapper React tipis: mount canvas, teruskan props, tampilkan overlay cutscene
    core/
      GameEngine.ts          merangkai semua modul & menjalankan satu frame
      SceneManager.ts        WebGLRenderer, lighting, siklus siang-malam, resize, render loop
      PlayerController.ts    input (keyboard / joystick / gesture), gerak, collision, animasi, kamera orang ketiga
      WorldManager.ts        dunia Baghdad, interior bangunan, relik, NPC, interaksi [E]
      CutsceneDirector.ts    cutscene pembuka sinematik
      RemotePlayersManager.ts  pemain lain: spawn/despawn, interpolasi (x,y,z,yaw), label nama/status
      DroneCameraController.ts kamera Guru: Free-Fly, Follow/Lock-On, Bird's-Eye
      droneRig.ts, snapshotInterpolation.ts, characterAnimation.ts, math.ts   (logika murni, ada tes)
```

### Mode Guru (kamera drone)
`<ThreeGameCanvas role="teacher" onEngineReady={(api) => ...} />` mengaktifkan kamera drone dan menyembunyikan avatar lokal.
- **Free-Fly**: `W A S D` gerak, `Spasi` naik, `Shift` turun, `Ctrl` boost, seret mouse = menoleh, roda = kecepatan.
- **Follow / Lock-On**: `2` (atau `Tab`) mengunci ke siswa; seret = orbit, roda = zoom, `Tab` / `Shift+Tab` = siswa berikut / sebelumnya.
- **Bird's-Eye**: `3`; `W A S D` / seret = geser peta, `Q` / `E` = putar, roda atau `Spasi` / `Shift` = zoom. `1` kembali ke Free-Fly.

`api.remotePlayers.upsert(...)` / `applySnapshot(...)` / `remove(id)` adalah satu-satunya pintu masuk untuk lapisan jaringan (Colyseus / Socket.io, Fase 2).

## Alur Permainan & Visual 3D
1. **Pemilihan Karakter (`CharacterSelectModal`)**: Pilih karakter **Siswa Laki-Laki (Tariq)** atau **Siswi Perempuan (Aisyah)** berseragam sekolah MTs dengan tas punggung biru dongker sesuai referensi karakter low-poly.
2. **Cutscene Prolog Ruang Kelas & Teleportasi**: Setelah memilih karakter, pemain menyaksikan adegan 3D belajar SKI di ruang kelas MTs lengkap dengan papan tulis, meja kayu, dan artefak Astrolab/Manuskrip bercahaya yang membuka portal waktu menuju Kota Baghdad.
3. **Eksplorasi 3D Kota Bundar Baghdad (`ThreeGameCanvas`)**:
   - Arsitektur rumah low-poly berdinding plester krem, rangka kayu cokelat tua, fondasi batu, atap sirap biru-teal, serta kubah pirus **Istana Khalifah**, **Baitul Hikmah**, **Pasar Baghdad**, dan **Pusat Pendidikan**.
   - Dikelilingi pegunungan & dataran tinggi gurun terakota low-poly, pohon kurma/halaman, kaktus gurun, dan Sungai Tigris berjembatan batu.
   - Dialog Visual Novel 2D beranimasi mulut, 5 tantangan mini-game per bab, kuis evaluasi per bab, ujian akhir, Ensiklopedia, Jurnal Misi, Lencana Prestasi, dan penyimpanan otomatis `LocalStorage`.

## Kontrol Permainan
- **Gerak**: `WASD` / `Tombol Panah` (atau Virtual Joystick pada perangkat sentuh)
- **Lari**: tahan `Shift` (kecepatan 1,5x)
- **Putar Kamera**: seret klik kiri mouse, atau `Q` / `R`
- **Geser Kamera (pan)**: seret klik kanan / klik tengah / `Shift` + seret; `I` `J` `K` `L`; dua jari di layar sentuh; atau tombol panah "Geser" di HUD. Tekan `C` (atau tombol target) untuk memusatkan kembali. Jarak geser dibatasi agar karakter tidak hilang dari layar.
- **Zoom**: roda mouse, cubit dua jari, atau tombol HUD
- **Interaksi NPC / Relik**: `E` atau tombol interaksi di layar
- **Lanjut Dialog**: `Spasi` / `Enter` / Klik kotak dialog
- **Menu Jeda**: `ESC`


## Upgrade Terbaru (lihat `UPGRADE_NOTES.md`)
- Fitur **geser kamera (pan)** + pinch-zoom sentuh.
- **Cutscene pembuka sinematik ±31 detik**: kelas SKI, guru menulis di papan, artefak menyala, portal waktu, lalu terbang masuk ke Kota Bundar Baghdad. `Spasi/Enter` = lanjut, `Esc` = lewati.
- **Siklus siang-malam** (10 menit per hari) dengan lentera jalan yang menyala saat malam, jam di HUD.
- Landmark & prop dari *Abbasiyah 3D World Production Upgrade* (gerbang kota, masjid jami' + menara, observatorium, bimaristan, unta, kuda, gerobak, guci, lentera, kurma) di `public/assets/abbasiyah/models/` (format `.glb`).
- 3 NPC penghuni baru (tabib, astronom, imam) dengan kostum mengikuti `Abbasiyah_NPC_Catalog.json`.
- Tes otomatis: `npm test`.

## Pipeline Aset 3D & Optimasi Drone View
- **Sumber** model ada di `tools/source-models/abbasiyah/*.obj|mtl`; game hanya memuat `.glb` di `public/assets/abbasiyah/models/`.
- **Konversi**: `npm run models:build` (OBJ+MTL → GLB + kompresi Draco) atau `npm run models:build:plain` (tanpa Draco, tanpa dependensi tambahan). Opsi: `--only Palm_Tree,Street_Lantern`, `--src`, `--out`. Konverter menanam rotasi Z-up→Y-up, meletakkan model di y = 0, menyatukan vertex, dan menjaga nama material (dipakai untuk lampu yang menyala malam).
- **Loader**: `GLTFLoader` + `DRACOLoader` (`abbasidAssets3d.ts`). Decoder Draco disalin dari `three` ke `public/draco/` otomatis oleh `predev` / `prebuild` (tanpa CDN, aman untuk jaringan sekolah).
- **Instancing** (`instancing3d.ts`, rencana murni di `instancePlan.ts`, `worldLayout3d.ts` dan `abbasidProps.ts`):
  - setiap model prop ditaruh dengan satu `InstancedMesh` per material, berapa pun jumlah salinannya (8 kurma, 16 lentera, 5 guci...);
  - bangunan prosedural dengan gaya + ukuran yang sama memakai satu template, dan semua mesh kecil dalam satu bangunan digabung per material, sehingga draw call per bangunan = jumlah materialnya, bukan jumlah mesh-nya.
- Cek performa: `api.getRenderStats()` (dari `onEngineReady`) mengembalikan draw call / segitiga frame terakhir.


## Hosting & Multiplayer Kelas
Lihat **DEPLOY.md** (cukup Vercel atau Netlify + Upstash gratis, atau mode laptop guru) dan **UPGRADE_NOTES.md** (arsitektur Fase 1–5).
