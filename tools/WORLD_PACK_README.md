# ABBASIYAH 3D WORLD — PRODUCTION UPGRADE PACK

## Isi paket
Paket mempertahankan seluruh model OBJ/MTL dari arsip awal dan menambahkan environment kit, interior modular, properti kehidupan kota, serta skrip integrasi Unity.

### Chapter
- Chapter 01 — Kelahiran Daulah Abbasiyah: aset Khorasan dan permukiman awal.
- Chapter 02 — Baghdad Kota Peradaban: istana, rumah, pasar, gerbang, masjid berjamaah, dan fasad berornamen.
- Chapter 03 — Puncak Peradaban Ilmu: Bait al-Hikmah, bimaristan, observatorium, rumah ilmuwan.
- Chapter 04 — Kemunduran Daulah Abbasiyah: bangunan rusak, puing, dan lingkungan terlantar.

### Aset tambahan
- `Shared_Modular_Environment_Kit/Models`: dinding, lantai, kolom, lengkung, kubah, minaret, panel geometri, frieze.
- `Shared_Interior_Modules/Models`: interior istana, rumah Baghdad, ruang baca Bait al-Hikmah, pasar tertutup, aula salat masjid.
- `Shared_Life_And_Props/Models`: NPC low-poly statis, unta, kuda, gerobak, guci, lentera.
- Semua model tambahan merupakan mesh OBJ dengan vertex/face dan material MTL, bukan gambar atau blueprint.

## Unity integration
1. Extract ZIP dan salin folder ke `Assets/AbbasiyahWorld/`.
2. Import `.obj` dan `.mtl`. Buat/konversi material ke URP/Lit jika proyek memakai URP.
3. Buat prefab dari setiap model. Untuk modul, gunakan pivot dan skala konsisten; ukuran dasar modul dinding/lantai adalah meter.
4. Tambahkan `AbbasiyahCollisionSetup` pada prefab arsitektur statis, lalu jalankan `Generate Mesh Colliders`. Untuk bangunan besar, collider sederhana berbasis box lebih efisien daripada MeshCollider kompleks.
5. Tambahkan `AbbasiyahLODSetup` dan isi Renderer untuk LOD0/LOD1/LOD2. **LOD1 dan LOD2 harus memakai mesh versi lebih sederhana yang dibuat di DCC (Blender) atau pipeline mesh simplification**; skrip hanya mengatur LODGroup dan tidak melakukan decimation otomatis.
6. Tambahkan `AbbasiyahNPCWander` pada NPC. Model NPC yang disediakan adalah placeholder low-poly statis; belum memiliki skeleton, skin weights, facial rig, atau animasi. Hubungkan Animator bila controller tersedia.
7. Tambahkan `AbbasiyahDayNightCycle` ke objek scene, lalu hubungkan Directional Light sebagai Sun. Atur Gradient ambient/fog di Inspector.
8. Tambahkan `AbbasiyahMobileOptimizer` pada bootstrap scene Android. Uji ulang nilai texture limit, shadow distance, dan frame rate pada perangkat target.

## Catatan produksi dan batasan
- Model asli tetap dipertahankan. Model tambahan adalah mesh low-poly modular dengan material warna dasar, cocok untuk blockout lanjutan dan vertical slice.
- Kubah, lengkung, ornamen, interior, dan props adalah interpretasi visual game era Abbasiyah, bukan rekonstruksi arkeologis tervalidasi.
- NPC/hewan belum berupa karakter produksi ber-skinning. Gerobak dan properti adalah mesh statis.
- Collision helper membuat MeshCollider dari MeshFilter; untuk performa Android, gunakan collider primitif/compound pada bangunan kompleks.
- LOD helper tidak menghasilkan mesh LOD otomatis. Buat mesh LOD1/LOD2 yang lebih ringan lalu assign pada Renderer.
- Belum termasuk tekstur PBR, lightmap UV, occlusion baking, shader khusus, rig humanoid, facial animation, NavMesh bake, audio, atau scene Unity siap-build. Ini adalah paket aset dan skrip integrasi, bukan project Unity lengkap.
