# Catatan Upgrade — The Golden Age (versi terbaru)

## Yang ditambahkan
| Area | Perubahan | File utama |
|---|---|---|
| Kamera | Pan/geser kamera (mouse kanan/tengah/Shift+seret, IJKL, 2 jari, tombol HUD, `C` pusatkan), pinch-zoom, batas jarak pan (15 m luar ruangan, 3,4 m dalam ruangan), kamera tetap mengikuti karakter saat bergeser | `src/game3d/cameraRig.ts`, `core/PlayerController.ts`, `GameHUD.tsx` |
| Cutscene awal | 6 adegan bersubtitle (typewriter), letterbox, judul, kamera spline sinematik, guru menulis→menoleh→membeku, artefak bersinar dan naik, berkas cahaya jendela, debu, spiral portal, white-out, lalu fly-in udara ke Baghdad yang mendarat tepat di kamera gameplay. Nama pemain disisipkan otomatis | `cutsceneTimeline.ts`, `cutsceneFx3d.ts`, `CutsceneOverlay.tsx` |
| Dunia 3D | Model OBJ zip "World Production Upgrade" dikonversi ke GLB (Z-up→Y-up dipanggang saat konversi) dan dimuat lewat GLTFLoader + DRACOLoader (flat shading), diletakkan di area kosong yang diverifikasi tes (tidak menabrak bangunan/NPC/relik, semua tujuan tetap terjangkau) | `tools/convert-models.ts`, `abbasidProps.ts`, `abbasidAssets3d.ts`, `instancing3d.ts` |
| Gameplay | Siklus siang-malam + jam HUD, lentera menyala malam, lari `Shift`, 3 NPC baru, optimasi mobile (pixel ratio & shadow map lebih ringan) | `dayNight.ts`, `ambientNpcs3d.ts` |
| Ruang kelas | Dinding belakang, jam dinding, panel bintang geometris, rak kitab | `models3d.ts` |

## Kontrol
`WASD`/panah gerak · `Shift` lari · seret kiri putar · klik kanan/Shift+seret/`IJKL` geser · `C` pusatkan · `Q/R` putar · scroll zoom · `E` interaksi · `Esc` jeda.

## Catatan jujur / batasan
- **Model GLTF karakter (zip pipeline karakter) tidak dipasang ke game.** Saat dirender, lengan terlepas dari badan dan rok berbentuk kerucut ke depan (sesuai catatan di README pipeline bahwa itu belum siap produksi). Karakter tetap memakai rig prosedural yang sudah teruji. GLTF, skrip Blender, dan concept art disimpan di `tools/character_pipeline/` sebagai referensi.
- Model OBJ pada pack bersifat *blockout* low-poly; dipakai sebagai landmark/prop pendukung, sedangkan bangunan utama tetap prosedural. Interior tidak diganti.
- Perubahan ini **belum dijalankan di browser** (lingkungan pembuatan tidak punya akses jaringan untuk memasang `three`/`vite`). Yang sudah diverifikasi: 37 tes otomatis logika murni (`npm test`), cek sintaks seluruh file, dan analisis tipe terbatas. Mohon jalankan `npm install && npm run dev` lalu `npm run lint` sekali untuk konfirmasi visual/tipe penuh.
- Skrip Unity sudah dikeluarkan dari proyek web (disimpan terpisah di luar repo). README pack dunia aslinya tetap di `tools/WORLD_PACK_README.md`.

---

# Fase 3 — Multiplayer Kelas (Socket.io) & Ujian HOTS

## Menjalankan
```bash
npm install            # memasang socket.io + socket.io-client (baru)
npm run server         # server kelas di :3001 (PORT=… untuk mengganti)
npm run dev            # klien di :3000; /socket.io di-proxy ke :3001 (VITE_CLASS_SERVER untuk mengganti)
# atau keduanya: npm run dev:all
```
Guru: layar judul → **Mode Guru** → isi nama, pilih quest wajib & durasi ujian → muncul **kode kelas 6 digit**.
Siswa: **Masuk Kelas** → kode, nama, avatar (`Student_Male` / `Student_Female_Hijab`).

## Alur 4 tahap (ditegakkan server)
| Tahap | Server | Klien siswa |
|---|---|---|
| 1 Lobby & cutscene | `teacher:start` → semua siswa dapat `startAt` yang sama (jam server + 1,5 dtk); klien mengonversi ke jam lokal dengan estimasi offset NTP-style (RTT terkecil) | Siswa berjalan di ruang kelas (interior `madrasah_main` yang dikunci) dan saling melihat; pada `startAt` `cutsceneTimeline`/`cutsceneFx3d` berjalan bersamaan |
| 2 Quest mandiri | Telemetri `(x,y,z,yaw)` + distrik + aktivitas tiap 100 ms diterima semua; server **hanya mengirim rekan ke siswa yang berada di ruang sosial (LOBBY/EXAM)** | `RemotePlayersManager.setEnabled(false)` + tidak ada paket rekan → dunia terasa solo |
| 3 Ruang ujian | Portal terbuka setelah server menerima semua quest wajib (`QUEST_DONE`, tidak bisa dipalsukan lewat telemetri); `enterExam` memvalidasi | Efek portal (`PortalFx` + flash layar) → interior `baitul_hikmah_hall` (tanpa pintu keluar); rekan terlihat lagi; `HotsExamModal` (kasus sejarah, timer server, peringatan pindah tab, auto-kirim saat waktu habis) |
| 4 Leaderboard | Server menilai jawaban sendiri; skor = 30% quest + 60% HOTS + 10% kecepatan (kecepatan dikali akurasi, jadi asal-cepat tidak untung); submit idempoten | Papan 3D di dinding ruang ujian + panel HUD, diperbarui live |

Guru: drone view memilih ruang yang dilihat (Lobby / Baghdad / Ruang Ujian), daftar siswa (aktivitas, distrik, progres quest, nilai), klik siswa = kunci kamera, **Akhiri Sesi**.

## Struktur kode baru
- `src/multiplayer/` — `protocol.ts` (event & tipe), `visibility.ts`, `clockSync.ts`, `ClassClient.ts`, `ClassNetworkBridge.ts`, `remoteMapping.ts`
- `src/shared/` — `classScoring.ts`, `hotsQuestions.ts` (8 soal studi kasus C4–C6)
- `server/` — `classroomCore.ts` (logika murni), `socketAdapter.ts` (antarmuka minimal), `index.ts`
- `src/classroom/` — `useClassSession`, `ClassEntryModal`, `LobbyPanel`, `TeacherDashboard`, `HotsExamModal`, `LeaderboardPanel`, `PortalFlash`
- Engine: `GameEngine.enterSpace/playExamPortal/setLeaderboard`, `WorldManager.enterLockedRoom/leaveLockedRoom/viewSpaceAsTeacher`, `core/PortalFx.ts`, `core/LeaderboardBoard.ts`, `DroneCameraController.jumpTo`

## Catatan jujur / batasan
- **Belum dijalankan dengan Socket.io sungguhan maupun di browser** (lingkungan tanpa jaringan; `socket.io` belum terpasang). Terverifikasi: 15 tes server (logika inti + adapter dengan socket palsu), 4 tes klien/bridge, 6 tes logika murni; seluruh `npm test` = 84 lulus, 2 gagal yang sudah ada sebelumnya karena `three` tidak terpasang. `tsc` hanya dicek dengan stub — jalankan `npm run lint` setelah `npm install`.
- Kunci jawaban HOTS ikut ter-bundle di klien (soal ditampilkan di sana); **penilaian tetap di server** dan klien tak bisa mengirim skor, tetapi siswa yang membongkar bundle bisa melihat kunci. Untuk ujian bertaruhan tinggi, pindahkan bank soal ke server.
- Lobby memakai ulang interior `madrasah_main` (bisa dijalani + tabrakan) — bukan set ruang kelas sinematik, yang tidak punya kolisi. Ruang ujian memakai `baitul_hikmah_hall`.
- Tidak ada *reconnect* dengan identitas sama: koneksi putus = pemain ditandai terputus; siswa yang sudah mengumpulkan tetap di leaderboard. Guru yang terputus tidak bisa mengambil alih kelas lagi (ruang ditutup 10 menit setelah kosong).
- Mode kelas memakai save sementara di memori; slot simpanan solo tidak disentuh.
- Siswa masih boleh melewati cutscene (Esc/Lewati) — start-nya sinkron, durasinya tidak dipaksa.
- Deteksi pindah tab hanya `visibilitychange`; tidak mencegah pelanggaran, hanya mencatat dan memperingatkan.

---

# Fase 4 — Teacher Drone View & Dashboard Pemantauan

| Kebutuhan | Implementasi |
|---|---|
| Teacher merender semua siswa sekaligus di Baghdad | Server selalu mengirim semua pose ke guru; `RemotePlayersManager` guru menampilkan semua siswa yang sedang di Baghdad bersamaan. Siswa yang sedang **di dalam bangunan** digambar di pintu bangunan itu (`placeAtDoorWhenIndoors`), jadi tidak hilang dari overview. Saat petualangan dimulai, tampilan guru otomatis pindah ke Baghdad. Siswa di lobby/ruang ujian/cutscene ada di ruang 3D berbeda — lihat lewat tombol **Lihat: Lobby / Baghdad / Ruang Ujian**. |
| Indikator warna di atas kepala | Hijau = eksplorasi, Kuning = dialog/NPC, Biru = ujian HOTS, Ungu = selesai (juga abu = terputus). Warna dipakai di titik label, permata (beacon) di atas kepala, daftar siswa, dan legenda (`multiplayer/statusColors.ts`). Quest wajib selesai/menunggu portal juga ungu. |
| Daftar siswa → kunci drone | Klik nama: pindah ke ruang siswa itu lalu `followStudent` (dicoba ulang ~1 detik sampai avatar muncul). |
| Mulai Cutscene Teleport | Tombol di header guru (tahap lobby) → `teacher:start`. |
| Pause/Freeze Semua Siswa | `teacher:freeze`: input semua siswa dibekukan + overlay; **timer ujian berhenti** dan tenggat digeser sebesar lama jeda di server (skor kecepatan tidak dirugikan); submit/masuk ujian ditolak saat jeda; pindah tab saat jeda tidak dihitung. |
| Paksa Masuk Ruang Ujian | Semua siswa yang belum di ruang ujian, atau satu siswa (ikon pintu di baris siswa): server menandai `forced` → siswa mengalami efek portal yang sama (menunggu dialog/modal selesai; bila masih cutscene, setelahnya). Skor quest dihitung apa adanya (parsial). |
| Tampilkan / Export Leaderboard CSV | Tombol **Leaderboard** (tampil/sembunyi panel) dan **Export CSV**: server (`teacher:results`, hanya guru) mengirim semua siswa termasuk yang belum mengumpulkan, plus jumlah pindah tab; CSV UTF-8 ber-BOM, sel yang diawali `= + - @` dinetralkan agar tidak jadi formula Excel. |

## Batasan
- Freeze **tidak menjeda cutscene** yang sedang berjalan (hanya input & ujian); setelah cutscene selesai siswa membeku.
- Siswa yang berada di dalam bangunan hanya terlihat di pintu, bukan posisi dalam ruangannya.
- Belum dijalankan di browser/Socket.io sungguhan (sama seperti Fase 3). Tes: 95 total, 93 lulus; 2 gagal lama karena `three` tidak terpasang (`abbasidProps`, `worldLayout3d`).

---

# Pembaruan akhir — Android/HP, nama siswa, hosting
- **HP/Android:** joystick sentuh kini juga muncul di lobby dan ruang ujian (sebelumnya hanya di Baghdad); guru dapat menerbangkan drone di layar sentuh (joystick + tombol naik/turun); panel guru bergantian di layar kecil; leaderboard di ruang ujian bisa dilipat; modal ujian/masuk kelas dapat di-scroll, tombol lebih besar, input 16px (tidak zoom otomatis); `overscroll-behavior: none` (tidak tarik-untuk-refresh), tinggi `100dvh`.
- **Nama siswa:** semua dialog memakai `{name}` (dialog NPC, pilihan jawaban, riwayat, cutscene, sapaan NPC ambient). Di mode kelas nama yang dipakai adalah nama yang ditetapkan server (mis. "Ani (2)" bila kembar), sehingga dialog, HUD, dan leaderboard seragam.
- **Hosting:** `DEPLOY.md`, `vercel.json`, `render.yaml`, `.env.example`; `tsx`/`esbuild` dipindah ke `dependencies` agar server bisa jalan di Render; `VITE_CLASS_SERVER_URL` dipakai klien.
- **Belum terverifikasi:** tampilan di perangkat Android sungguhan dan build Vercel/Render (tidak ada jaringan/browser di lingkungan pengembangan ini).

---

## Fase 5 — Server kelas tanpa server (Vercel / Netlify saja)

**Permintaan:** hosting cukup Vercel atau Netlify, struktur game tidak diubah, dan sesi tidak dibatasi 5–15 menit.

**Yang berubah (hanya lapisan server + transport klien):**
- `server/classroomCore.ts` — aturan permainan sama persis. Ditambah: `exportRoom/importRoom` (status ruang sebagai JSON), `resume/markStale` (siswa tersambung kembali), `posesFor/snapshotFor` (pose per penerima), `join` idempoten, `cutsceneLeadMs`, `sanitizeTelemetry`.
- `server/http/store.ts` — `RoomStore`: `MemoryStore` (tes/mode laptop) dan `UpstashStore` (Redis lewat REST `fetch`, tanpa paket tambahan). Penulisan ruang memakai compare-and-set (skrip Lua) pada nomor versi.
- `server/http/handler.ts` — host stateless: tiap permintaan memuat ruang → `ClassroomCore` → simpan (CAS + backoff acak, 12 percobaan). Pose dan "terakhir terlihat" disimpan di hash terpisah, sehingga telemetri tidak pernah menyebabkan konflik tulis pada dokumen ruang. Identitas = token rahasia di perangkat; id publik diturunkan dengan SHA-256 (id yang disiarkan tidak bisa dipakai menyamar).
- `server/http/{entry,vercelEntry,netlifyEntry}.ts` + `tools/build-functions.mjs` → `api/class.js` (Vercel) dan `netlify/functions/class.mjs` (Netlify). Dibundel menjadi satu file tanpa dependensi karena proyek ini ESM; **file hasil bundel ikut di-commit** (Vercel mendeteksi `api/*` dari sumber), `npm run build` membuatnya ulang.
- `src/multiplayer/PollingSocket.ts` — klien berbentuk socket (`ClientSocketLike`) di atas HTTP polling. `ClassClient`, `ClassNetworkBridge`, dan seluruh UI **tidak berubah**. Event sekali-jalan (`session:cutscene` untuk yang terlambat, `exam:force`) lewat kotak keluar di dokumen ruang; leaderboard/awal cutscene/akhir sesi diturunkan dari `room:state`.
- `connectClassServer` memilih transport: HTTP polling (default) atau Socket.io (`VITE_CLASS_TRANSPORT=socket`).
- `server/index.ts` — mode laptop: `POST /api/class` (MemoryStore) + Socket.io.

**Jeda polling (ditentukan server):** guru 1 dtk; siswa 2 dtk (lobi/cutscene/ujian), 3 dtk saat menjelajah. Siswa yang menjelajah mengirim `np` (tidak membaca pose orang lain) untuk menghemat satu perintah Redis. Waktu mulai cutscene diberi jeda 3,5 dtk agar semua siswa sempat menerima sebelum waktunya.

**Catatan jujur / batasan:**
- Tervalidasi: 11 tes baru (`server/http/handler.test.ts`) termasuk 30 siswa bergabung bersamaan, gangguan jaringan, siswa tertidur lalu kembali, ujian 60 menit + freeze, Upstash REST (emulator), serta uji nyata bundel Vercel & Netlify dan server laptop lewat HTTP sungguhan. **Belum pernah dijalankan** di Vercel, Netlify, atau Upstash sungguhan, dan UI belum dibuka di browser/HP sungguhan.
- Gerak avatar di lobi/ruang ujian dan di dashboard guru memakai pose tiap 1–3 dtk, jadi kurang halus dibanding WebSocket (interpolasi di `RemotePlayersManager` membantu).
- Kuota gratis Upstash: 500 ribu perintah/bulan; ±100 ribu perintah untuk satu kelas 30 siswa × 45 menit (hitungan perkiraan).
- Refresh tab siswa = harus masuk lagi dengan kode (token dibuat ulang).
- Tidak ada pembatasan laju per-IP; siapa pun yang tahu alamat bisa membuat kelas (membuka kuota Redis).
