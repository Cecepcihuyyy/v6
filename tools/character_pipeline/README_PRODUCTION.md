# Abbasiyah 3D Character Production Pipeline

## Audit terhadap ZIP sumber
Paket sumber berisi 4 model GLTF (siswa laki-laki, siswi berhijab, guru laki-laki, guru perempuan berhijab), file BIN, dan beberapa gambar konsep. Model GLTF memiliki mesh modular terpisah serta node hierarki yang menyerupai skeleton, tetapi **tidak memiliki skin/skeletal binding** (`skins: 0`). File juga belum memiliki blend shape wajah. Karena itu, file sumber belum dapat disebut karakter humanoid produksi dengan weight painting dan facial animation.

## Isi paket ini
- `Source_Project/`: salinan proyek yang diberikan, tidak ditimpa.
- `Blender/build_production_characters.py`: pipeline Blender 4.x untuk mengimpor GLTF, menggabungkan objek mesh menjadi satu objek mesh, membuat armature humanoid, menjalankan automatic weight assignment, membuat shape keys Smile/Blink/Talk_A/Talk_O, membuat action Idle/Walk/Run/Talk, lalu mengekspor FBX.
- `Unity/Assets/Scripts/AbbasiyahNpcProfile.cs`: komponen Unity untuk ekspresi, trigger dialog, dan penggerak blendshape mulut.
- `Unity/Assets/Data/Abbasiyah_NPC_Catalog.json`: profil NPC bertema Abbasiyah; mengganti konsep guru modern menjadi tokoh/karakter era Abbasiyah.

## Menjalankan pipeline Blender
Gunakan Blender 4.x dengan glTF importer dan FBX exporter:
```bash
blender --background --python Blender/build_production_characters.py -- --input Source_Project/School_Characters_Unity/Assets/Characters --output Exports
```
Hasil FBX akan muncul di folder `Exports`. Setelah impor ke Unity:
1. Rig > Animation Type: Humanoid.
2. Avatar Definition: Create From This Model.
3. Periksa pose T, mapping humanoid, skala, dan orientasi.
4. Tambahkan Animator Controller dengan state Idle, Walk, Run, Talk, Greet.
5. Hubungkan SkinnedMeshRenderer ke komponen `AbbasiyahNpcProfile`.
6. Periksa ulang bobot bahu, siku, pinggul, lutut, rok, dan pakaian. Automatic weights adalah tahap awal, bukan pengganti weight cleanup manual.

## Perubahan desain yang dituju
- Siswi SMP: rok biru; varian berhijab dan tanpa hijab.
- Varian rambut perempuan: ponytail/kuncir, wolf cut, messy bun, bob, dan variasi panjang.
- Siswa SMP: variasi rambut rapi, two-block, comma hair, dan mullet; tetap memakai seragam SMP.
- NPC guru modern diubah menjadi tokoh/penduduk era Abbasiyah: Harun ar-Rasyid, Al-Ma'mun, Al-Khwarizmi, tabib, pustakawan Bait al-Hikmah, dan murid Baghdad.
- Busana NPC historis menggunakan tunik/jubah/sorban sesuai peran, bukan seragam sekolah modern.

## Batasan penting
Pipeline ini adalah alat konversi yang harus dijalankan di Blender. Dalam sesi ini Blender tidak tersedia, sehingga FBX hasil rigging, weight painting yang sudah dibersihkan, dan varian rambut/rok yang sudah dimodelkan belum dapat diklaim sebagai hasil jadi. Script membuat armature dan bobot otomatis sebagai baseline; pemeriksaan artistik dan perbaikan manual tetap diperlukan sebelum produksi final.
