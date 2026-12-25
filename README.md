# HealthCare Mobile — REST API (`0140_API_HealthCareMobile`)

Backend REST API untuk aplikasi klinik **HealthCare Mobile** (SRS `HealthCareMobile-SRS-0140`).
- **Nama / NIM**: Randi Rozikin (`20240140140`)
- **Stack**: Node.js (`>=22`), Express.js, MySQL / MariaDB (`InnoDB`, `utf8mb4_unicode_ci`), JWT Access & Refresh Token, Argon2id, `express-validator`, `multer`, Helmet, Rate Limit.
- **Konvensi Respons**: JSON seragam `{ success, message, data }`.

---

## 1. Prasyarat & Instalasi Lokal

1. Pastikan **Node.js LTS** dan **MySQL 8 / MariaDB (XAMPP/Laragon)** aktif.
2. Import [database/schema.sql](database/schema.sql) ke database `healthcare_mobile`.
3. Salin `.env.example` menjadi `.env`, lalu sesuaikan kredensial DB dan kedua secret JWT (`JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`).
4. Jalankan perintah berikut:
   ```bash
   npm install
   npm run seed
   npm run dev
   ```
5. Cek kesehatan server di `http://localhost:3000/api/health`.

### Akun Demo (hasil `npm run seed`)
| Role | Email | Password |
|---|---|---|
| Pasien | `pasien@healthcare.local` | `Pasien12345` |
| Dokter | `budi.santoso@healthcare.local` | `Dokter12345` |
| Admin | `admin@healthcare.local` | `Admin12345` |

---

## 2. Daftar Endpoint Utama

| Modul | Method & Endpoint | Akses |
|---|---|---|
| **Health** | `GET /`, `GET /api/health` | Publik |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout` | Publik / Login |
| **Users** | `GET /api/users/me`, `PATCH /api/users/me` | Login |
| **Catalog** | `GET /api/catalog/polyclinics`, `GET /api/catalog/specializations`, `GET /api/catalog/doctors`, `GET /api/catalog/doctors/:id/availability` | Login |
| **Appointments** | `POST /api/appointments`, `GET /api/appointments`, `POST /api/appointments/:id/batal`, `PATCH /api/appointments/:id/cancel`, `PATCH /api/appointments/:id/status` | RBAC (Pasien/Dokter/Admin) |
| **Medical Records** | `GET /api/medical-records`, `GET /api/medical-records/:id`, `POST /api/medical-records`, `PATCH /api/medical-records/:id`, `POST /api/medical-records/:id/files`, `GET /api/medical-records/files/:fileId/download`, `GET /api/medical-records/:id/resep` | Pasien (milik sendiri, `akses_pasien=1`) & Dokter penanggung jawab (**Admin ditolak `403`**) |
| **Admin** | `GET /api/admin/ringkasan`, `GET/POST /api/admin/polyclinics`, `PATCH /api/admin/polyclinics/:id`, `GET /api/admin/doctors`, `PATCH /api/admin/doctors/:id`, `GET /api/admin/patients` | Admin |

---

## 3. Deploy ke Vercel

Proyek sudah dilengkapi [api/index.js](api/index.js) dan [vercel.json](vercel.json) untuk dijalankan sebagai Vercel Function (Fluid Compute).

1. Gunakan database **MySQL Cloud** (misalnya TiDB Cloud Serverless, Aiven MySQL, atau Railway MySQL) karena `localhost` / XAMPP tidak dapat diakses dari Vercel.
2. Import repository `0140_API_HealthCareMobile` di dashboard Vercel.
3. Tambahkan **Environment Variables**: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL=true`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `ACCESS_TOKEN_TTL=15m`, `REFRESH_TOKEN_DAYS=30`, `CORS_ORIGIN=*`.
4. Klik **Deploy**.

> **Catatan Penyimpanan Berkas**: Pada serverless Vercel, unggahan fisik di `/tmp/medical-records` bersifat sementara (*ephemeral*). Untuk produksi penuh, gunakan object storage eksternal (seperti Vercel Blob / S3). Endpoint resep digital PDF (`GET /api/medical-records/:id/resep`) di-generate langsung di memori sehingga berfungsi penuh di Vercel.

---

## 4. Progress Mingguan (Weekly Progress)

Berikut adalah linimasa pengembangan backend **HealthCare Mobile API** (Pertemuan 9 – 16) berdasarkan riwayat `git commit`:

### 📅 Pertemuan 9
- **Inisialisasi Proyek & Skema Database MySQL** ( `e204ddc` ): Setup proyek Node.js/Express, `.gitignore`, `.env.example`, `package.json`, serta perancangan skema `database/schema.sql` (`InnoDB`, `utf8mb4_unicode_ci`) mencakup 10 tabel inti SRS (`roles`, `users`, `patients`, `polyclinics`, `specializations`, `doctors`, `doctor_schedules`, `appointments`, `medical_records`, `medical_record_files`) dan tabel `refresh_tokens` dengan constraint `UNIQUE` pada `active_slot_key`.

### 📅 Pertemuan 10
- **Koneksi Pool Database & Seeding Akun Demo** ( `5a1594c` ): Implementasi `src/config/db.js` dengan dukungan SSL opsional untuk database cloud serta script `src/seed.js` idempoten menggunakan hashing **Argon2id** untuk data awal poliklinik, spesialisasi, dokter, jadwal praktik, janji temu, dan rekam medis contoh.

### 📅 Pertemuan 11
- **Sistem Autentikasi JWT, RBAC & Validasi Input** ( `1df8032` ): Pembuatan utilitas token (`tokens.js`), middleware `authenticate`, `allowRoles` (RBAC untuk Pasien, Dokter, Admin), `validate` (`express-validator`), `errorHandler`, serta endpoint `/api/auth/register`, `/login`, `/refresh` (rotasi hash SHA-256), dan `/logout`.

### 📅 Pertemuan 12
- **API Profil Pengguna, Katalog Dokter & Ketersediaan Jadwal** ( `33e43fe` ): Implementasi `GET/PATCH /api/users/me` serta modul katalog (`polyclinics`, `specializations`, pencarian/filter `doctors`, dan perhitungan slot ketersediaan `doctors/:id/availability`).

### 📅 Pertemuan 13
- **Manajemen Janji Temu Transaksional** ( `a8dc22d` ): Pembuatan endpoint booking transaksional (`BEGIN ... FOR UPDATE`) dengan pencegahan double-booking (`409 SLOT_TERISI` / `PASIEN_BENTROK`), filter riwayat berbasis role, pembatalan, dan validasi transisi status (`Menunggu -> Dikonfirmasi -> Selesai / Dibatalkan`).

### 📅 Pertemuan 14
- **Modul Rekam Medis, Unggah Berkas & Generator Resep PDF** ( `bd8ca3f` ): Implementasi CRUD rekam medis dengan pembatasan ketat (Admin diblokir `403`, dokter hanya mengakses janji miliknya, pasien sesuai flag `akses_pasien`), unggah/unduh berkas pemeriksaan via `multer`, serta generator PDF resep digital tanpa dependency eksternal (`src/utils/pdf.js`).

### 📅 Pertemuan 15
- **Endpoint Ringkasan & Master Data Admin** ( `ee21097` ): Pembuatan endpoint `/api/admin/ringkasan`, manajemen poliklinik (`GET/POST/PATCH`), manajemen status aktif dokter (`GET/PATCH`), dan daftar pencarian pasien (`GET /api/admin/patients`).

### 📅 Pertemuan 16
- **Persiapan Deployment Vercel Serverless** ( `ca4103c` ): Penyesuaian `src/server.js` agar mengekspor Express `app` tanpa memblokir serverless runtime, penambahan entrypoint `api/index.js`, konfigurasi `vercel.json`, serta penyesuaian direktori upload `/tmp` ketika berjalan di Vercel.
