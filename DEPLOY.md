# Panduan Hosting — cukup Vercel **atau** Netlify

Game, halaman **guru**, halaman **siswa**, dan **server kelas** semuanya berjalan di **satu situs** di Vercel (atau Netlify). Tidak ada server lain yang harus kamu kelola, dan tidak ada koneksi yang terus terbuka, sehingga **tidak ada batas 5 atau 15 menit**. Kelas boleh berlangsung selama diperlukan.

| Bagian | Isi | Di mana |
|---|---|---|
| Game + halaman guru & siswa | Peran dipilih di layar judul | Vercel / Netlify (statis) |
| Server kelas | `api/class.js` (Vercel) atau `netlify/functions/class.mjs` (Netlify), alamat `/api/class` | Vercel / Netlify (fungsi) |
| Data kelas | kode kelas, siswa, nilai, leaderboard | **Upstash Redis** (layanan data gratis, hanya perlu dibuatkan sekali) |

> Fungsi di Vercel/Netlify tidak punya memori yang bertahan antar-permintaan, jadi data kelas disimpan di Upstash. Itu bukan server yang harus kamu rawat: cukup buat sekali dan salin dua nilai.

Urutan: **GitHub → Upstash → Vercel atau Netlify → uji.**

---

## 1. Unggah proyek ke GitHub
Di terminal VS Code, di folder yang berisi `package.json`:
```bash
git init
git add .
git commit -m "The Golden Age"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main
```
(Buat dulu repositori kosong di GitHub. Jangan unggah `node_modules`; sudah diabaikan `.gitignore`.) Folder `api/` dan `netlify/` **harus ikut terunggah**.

## 2. Buat database Upstash (gratis)
1. Daftar di **upstash.com** (boleh dengan akun Google/GitHub).
2. **Create Database** → Type: **Redis**, Region pilih yang dekat (mis. **Singapore**), paket **Free**.
3. Buka database itu, bagian **REST API**, salin dua nilai:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`

> Paket gratis Upstash: 500 ribu perintah per bulan, 250 MB, dan halaman harganya tidak menyebut kartu untuk paket gratis. Jangan memasukkan kartu kecuali kamu memang ingin upgrade.
> Jika di Vercel kamu menambah Upstash lewat tab **Storage / Marketplace**, variabelnya (`KV_REST_API_URL`, `KV_REST_API_TOKEN`) otomatis dikenali; tidak perlu menyalin apa pun.

## 3A. Deploy di Vercel
1. **vercel.com/new** → impor repositori.
2. Pengaturan terisi otomatis dari `vercel.json` (Framework **Vite**, Output `dist`).
3. **Environment Variables** → tambahkan `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN` (nilai dari langkah 2).
4. **Deploy**. Alamat hasilnya, mis. `https://golden-age.vercel.app`.

## 3B. Deploy di Netlify (alternatif)
1. **app.netlify.com** → **Add new site → Import an existing project** → pilih repositori.
2. Pengaturan terisi dari `netlify.toml` (Build `npm run build`, Publish `dist`, Functions `netlify/functions`).
3. **Site configuration → Environment variables** → tambahkan dua variabel Upstash yang sama.
4. **Deploy**.

> Variabel diubah setelah deploy? Lakukan **Redeploy** agar fungsi membacanya.

## 4. Uji (lakukan sebelum hari-H)
1. Buka `https://alamat-kamu/api/class` di browser: harus muncul `{"ok":true,...,"storage":"configured"}`. Jika muncul pesan tentang penyimpanan data, variabel Upstash belum terisi (atau belum di-Redeploy).
2. Laptop → **Mode Guru** → buat kelas → catat kode 6 digit.
3. HP Android (Chrome) → alamat yang sama → **Masuk Kelas** → kode, nama panggilan, avatar.
4. Guru: **Mulai Cutscene Teleport**, lalu jalankan sampai ujian dan leaderboard. Uji dengan 2–3 perangkat.

---

## Cara kerjanya (singkat)
- Setiap perangkat menanyakan kabar terbaru ke `/api/class` secara berkala (polling): **guru tiap 1 detik, siswa 2 detik** di lobi/ujian dan **3 detik** saat menjelajah. Server yang menentukan jedanya.
- Posisi siswa dikirim bersama polling, jadi gerak avatar di dashboard guru dan di lobi/ruang ujian **terlihat sedikit lebih "melompat"** daripada versi WebSocket. Itu harga tanpa server khusus.
- Identitasmu adalah token acak di perangkat. Jika HP terkunci atau sinyal putus, siswa otomatis **tersambung kembali** pada polling berikutnya. Jika tab di-refresh, siswa harus **masuk lagi dengan kode** (nama yang sama boleh dipakai).
- Durasi ujian diatur guru **5–60 menit** (slider saat membuat kelas). Tidak ada pemutusan di tengah ujian.
- Ruang kelas hidup **12 jam** sejak perubahan terakhir, lalu dihapus otomatis.
- Siswa yang tidak terdengar kabarnya >25 detik tampil **Terputus** (kursinya tetap ada); siswa yang menghilang dari lobi >5 menit dikeluarkan.

## Perkiraan pemakaian kuota gratis Upstash
Satu polling siswa = 2–3 perintah, guru = 3 perintah. Perkiraan **satu kelas 30 siswa selama 45 menit ≈ 100 ribu perintah**, jadi kira-kira **4–5 kelas penuh per bulan** pada paket gratis. Kelas lebih kecil lebih hemat. Pantau di dashboard Upstash (**Usage**). Jika kuota habis, kelas baru gagal dibuat sampai bulan berikutnya atau sampai kamu upgrade. Ini perkiraan hitungan, bukan hasil uji dengan layanan sungguhan.

## Dipakai di kelas sungguhan
- **Guru sebaiknya memakai laptop/PC**; layar HP membuat dashboard sempit. Siswa bisa memakai HP.
- Fungsi serverless bisa "dingin" (permintaan pertama sedikit lebih lambat, beberapa detik). Buka halaman beberapa menit sebelum kelas.
- Jika tab siswa disembunyikan (pindah aplikasi) browser memperlambat pengatur waktunya; siswa tampil Terputus dan tersambung lagi begitu tab dibuka kembali.
- **Domain sendiri** (opsional): Vercel → Settings → Domains.

## Pemecahan masalah
| Gejala | Penyebab & solusi |
|---|---|
| "Penyimpanan data kelas belum disetel" | Variabel Upstash belum diisi di Vercel/Netlify, atau belum **Redeploy** setelah mengisinya. |
| "Penyimpanan data (Upstash) menolak permintaan (HTTP 401)" | URL/token salah salin (jangan ada spasi/tanda kutip). |
| `api/class` memberi 404 di Vercel | Folder `api/` belum terunggah ke GitHub. Jalankan `npm run build:functions`, commit, push. |
| "Server sedang sibuk" sesaat | Banyak siswa menulis bersamaan; aplikasi mencoba ulang otomatis. |
| Kuota Upstash habis | Lihat bagian perkiraan kuota. |
| Build Vercel gagal saat `npm install` (ERESOLVE) | Ubah **Install Command** menjadi `npm install --legacy-peer-deps`. |
| Layar hitam di HP lama | Pakai Chrome terbaru, tutup tab lain; WebGL harus aktif. |

---

## Mode laptop guru (tanpa internet/akun apa pun)
Cocok jika sekolah tidak punya internet stabil. Guru dan siswa harus **satu Wi-Fi** (atau hotspot HP guru). Data disimpan di memori laptop guru.

1. Terminal 1: `npm run server`   (port 3001)
2. Terminal 2: `npm run dev`      (port 3000)
3. Cari alamat IP laptop (Windows: `ipconfig` → *IPv4 Address*, mis. `192.168.1.20`).
4. Guru membuka `http://localhost:3000`; siswa membuka `http://192.168.1.20:3000`.
5. Jika siswa tidak bisa membuka, izinkan Node.js di firewall Windows untuk jaringan **Private**. Wi-Fi sekolah kadang mengisolasi perangkat; gunakan hotspot HP.

Laptop guru tidak boleh tidur atau ditutup selama kelas.

## Opsi lanjutan: server Socket.io terpisah (Render/VPS)
Masih tersedia untuk yang punya server sendiri (WebSocket sungguhan, gerakan lebih halus). Jalankan `npm run start:server` di server, lalu di Vercel/Netlify set `VITE_CLASS_TRANSPORT=socket` dan `VITE_CLASS_SERVER_URL=https://alamat-server`, serta `CORS_ORIGIN` di server. `render.yaml` disediakan untuk Render. Ruang kelas di mode ini disimpan di memori server (hilang bila server restart).
