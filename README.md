# CareRoute

Cari rumah sakit di Medan dan kota besar Indonesia. Peta tampil langsung di halaman (rute digambar di dalam peta, tanpa
membuka tab baru), rumah sakit disarankan oleh **model AI buatan sendiri**, dan ada chatbot kesehatan berbasis Gemini.

- `backend/`: API FastAPI + model AI (`backend/app/ml/`)
- `frontend/`: React, TypeScript, Vite
- `notebooks/Model_AI_Rekomendasi_RS.ipynb`: penjelasan model, alasan memilih algoritma, dan hasilnya

## Menjalankan

1. Salin `.env.example` menjadi `.env` (dibuat otomatis oleh `./run` bila belum ada), lalu isi:
   - `VITE_GOOGLE_MAPS_API_KEY`: kunci Google Maps. Aktifkan **Maps JavaScript API** dan **Directions API** (untuk rute di peta).
     Kosong = peta OpenStreetMap.
   - `GEMINI_API_KEY`: kunci Gemini untuk chatbot (https://aistudio.google.com/apikey). Kosong = chatbot memakai pencocokan kata kunci.
2. Jalankan dari folder proyek: `./run` (PowerShell atau Git Bash; di Command Prompt ketik `run`). Alamat: http://localhost:5173.

Hanya ada **satu** file pengaturan, `.env` di folder utama; `backend/.env` dan `frontend/.env` lama tidak dipakai lagi.

### Menjalankan manual

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python -m app          # API di http://127.0.0.1:8000 (dokumentasi di /docs)

cd frontend
npm install
npm run dev                          # web di http://localhost:5173
```

### Tes

```powershell
cd backend;  .venv\Scripts\python -m pytest
cd ..\frontend; npm run lint; npm run build
```

## Model AI rekomendasi (buatan sendiri)

Kode: `backend/app/ml/`. Algoritma: **conditional logit** (regresi softmax atas daftar kandidat), dilatih dengan Adam + L2,
ditulis dari nol dengan numpy. Saat dipakai hanya Python murni (tanpa numpy).

| File | Isi |
|---|---|
| `features.py` | 11 fitur per rumah sakit (jarak, waktu tempuh, tempat tidur, status, rating, kelas, kelengkapan, IGD, interaksi darurat) |
| `model.py` | `ChoiceModel` (pelatihan, simpan/muat) dan `HospitalRanker` (peringkat + alasan yang bisa dibaca) |
| `simulate.py` | pembangkit skenario pelatihan sintetis di Medan |
| `train.py` | `python -m app.ml.train` melatih ulang dan menulis `weights.json` |

Mengapa algoritma ini (ringkasan; tabel perbandingan lengkap ada di notebook): bobot bisa dibaca dan dijelaskan, cocok untuk
masalah "pilih 1 dari K", ringan di CPU, butuh sedikit data (11 bobot), tidak bergantung API luar, dan aman digabung dengan
aturan keras (layanan harus cocok, rumah sakit yang melapor penuh di belakang).

Melatih ulang atau membuka notebook: `backend\.venv\Scripts\python -m pip install -r backend\requirements-train.txt`.

**Batasan penting:** belum ada data pilihan pasien yang nyata, jadi model dilatih pada **skenario simulasi**. Akurasi di notebook
membuktikan model bisa mempelajari pola dari data pilihan, bukan bahwa sarannya sudah teruji pada pasien sungguhan.

## Data rumah sakit

`backend/app/data/hospitals_id.json`: 20 rumah sakit di Medan dan 11 rumah sakit rujukan di kota lain. **Koordinat perkiraan.
Kapasitas tempat tidur dan rating adalah angka simulasi**, bukan laporan resmi rumah sakit. Nomor telepon sengaja dikosongkan.
Ganti dengan sumber yang dikelola sebelum dipakai nyata:

```
DATA_SOURCE=file
FACILITY_DATA_FILE=path/ke/rumah-sakit.json
```

Format: array JSON. Wajib: `id`, `name`, `type`, `lat`, `lon`, `services`. Opsional: `kelas` (A-D), `city`, `area`, `address`, `phone`,
`website`, `hours`, `availability`, `rating`. Isian yang tidak diketahui dibiarkan kosong dan tampil sebagai belum tersedia.
Id layanan ada di `backend/app/catalog.py`.

## Chatbot kesehatan

`backend/app/assistant.py`. Gemini dipanggil lewat REST dengan kunci di header. Pengaman:

- **Hanya topik kesehatan.** Model wajib menandai `topic`; bila bukan kesehatan, jawabannya **dibuang di server** dan diganti
  pesan tetap. Tanpa kunci Gemini, filter memakai daftar kata kesehatan.
- Frasa darurat (`catalog.py`, salinan di `frontend/src/lib/emergency.ts`) ditangani aturan tetap sebelum model dipanggil.
- Tidak mendiagnosis atau meresepkan. Koordinat pengguna tidak dikirim ke Gemini; daftar rumah sakit selalu dari data sendiri.

## API

| Method dan path | Fungsi |
|---|---|
| `GET /api/meta` | Layanan dan integrasi yang aktif |
| `GET /api/model` | Bobot dan metrik model AI |
| `GET /api/facilities`, `GET /api/facilities/{id}` | Daftar dan detail |
| `POST /api/facilities/recommend` | Cari, filter, urutkan oleh model AI |
| `POST /api/facilities/{id}/context` | Detail perjalanan dan alternatif |
| `GET`, `POST /api/facilities/{id}/reviews` | Komentar pengunjung (belum diverifikasi) |
| `POST /api/chat` | Chatbot kesehatan |

## Sebelum dipakai nyata

- Hubungkan sumber data rumah sakit dan kapasitas yang dikelola (mis. SIRANAP). Saat ini tidak ada integrasi langsung.
- Latih ulang model dengan data pilihan pengguna yang nyata (dengan persetujuan).
- Minta tenaga medis meninjau daftar frasa darurat dan instruksi chatbot. Pencocokan frasa pasti ada yang terlewat.
- Batasi kunci Google Maps dengan HTTP referrer. Kunci `VITE_` terlihat oleh pengunjung.
- Tambahkan autentikasi/moderasi ulasan, HTTPS, pembatas laju bersama, dan basis data produksi.
- Tinjau kewajiban UU PDP untuk data lokasi dan teks kesehatan.
