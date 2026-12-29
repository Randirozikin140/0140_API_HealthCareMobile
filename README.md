# HealthCare Mobile — REST API (`0140_API_HealthCareMobile` / `0140_HealthCareMobile_PWS`)

Backend REST API untuk aplikasi klinik **HealthCare Mobile** yang diselaraskan penuh dengan **SRS `HealthCareMobile-SRS-0140`** dan ketentuan **Final Project Pengembangan Web Service (PWS) 2026**.

- **Nama / NIM**: Randi Rozikin (`20240140140`)
- **Stack**: **Node.js (`>=22`)**, **Express.js**, **PostgreSQL (Supabase)**, **Sequelize ORM**, **JWT** (Access + Refresh Token), **bcrypt**, **RBAC**, **Multer** (+ Supabase Storage opsional), **Swagger / OpenAPI 3.0**, Helmet, Rate Limit.
- **Konvensi Respons**: JSON seragam `{ success, message, data }`.
- **Swagger UI**: **`/api-docs`** (spesifikasi JSON di **`/api-docs.json`**).

---

## 1. Arsitektur Modular (`Routes → Middleware → Controller → Model → PostgreSQL`)

```text
api/index.js                    Entrypoint Vercel Serverless Function
database/
  schema.postgres.sql           Skema PostgreSQL Supabase (11 tabel, partial unique index, triggers)
  schema.sql                    Skema legacy MySQL/MariaDB (riwayat versi awal)
src/
  config/database.js            Koneksi pool Sequelize + PostgreSQL SSL
  models/                       11 Model Sequelize + asosiasi (index.js)
  middleware/                   auth.js (JWT), rbac.js, validate.js, error.js (Sequelize/PG)
  controllers/                  Logika aplikasi per domain (Auth, User, Catalog, Appointment, Medical, Admin)
  routes/                       Definisi endpoint REST API
  docs/openapi.js               Spesifikasi OpenAPI 3.0 (32 path, Bearer Auth)
  utils/                        tokens.js, pdf.js, storage.js (Multer + Supabase Storage)
  seed.js                       Seeding idempoten berbasis Sequelize + bcrypt
  server.js                     Express app, Swagger UI, healthcheck
```

---

## 2. Daftar Fitur CRUDS Lengkap (7 Fitur Utama)

| Fitur | Create | Read | Update | Delete (Soft) | Search | Akses |
|---|---|---|---|---|---|---|
| **Poliklinik** | `POST /api/admin/polyclinics` | `GET /api/catalog/polyclinics`, `GET /api/admin/polyclinics/:id` | `PUT/PATCH /api/admin/polyclinics/:id` | `DELETE /api/admin/polyclinics/:id` | `?q=` | Publik login / Admin |
| **Spesialisasi** | `POST /api/admin/specializations` | `GET /api/catalog/specializations`, `GET /api/admin/specializations/:id` | `PUT/PATCH /api/admin/specializations/:id` | `DELETE /api/admin/specializations/:id` | `?q=` | Publik login / Admin |
| **Dokter** | `POST /api/admin/doctors` | `GET /api/catalog/doctors`, `GET /api/catalog/doctors/:id` | `PUT/PATCH /api/admin/doctors/:id` | `DELETE /api/admin/doctors/:id` | `?q=&idPolyclinic=&idSpecialization=` | Publik login / Admin |
| **Jadwal Dokter** | `POST /api/admin/schedules` | `GET /api/admin/schedules`, `GET /api/catalog/doctors/:id/availability` | `PUT/PATCH /api/admin/schedules/:id` | `DELETE /api/admin/schedules/:id` | `?idDoctor=&hari=&q=` | Publik login / Admin |
| **Janji Temu** | `POST /api/appointments` (transaksional) | `GET /api/appointments`, `GET /api/appointments/:id` | `PUT/PATCH /api/appointments/:id`, `PATCH /:id/status` | `DELETE /api/appointments/:id`, `PATCH /:id/cancel` | `?q=&status=&date=` | Pasien/Dokter/Admin |
| **Rekam Medis** | `POST /api/medical-records` | `GET /api/medical-records`, `GET /api/medical-records/:id`, `GET /:id/resep` (PDF) | `PUT/PATCH /api/medical-records/:id` | `DELETE /api/medical-records/:id` (arsip) | `?q=` | Pasien & Dokter (**Admin `403`**) |
| **Pasien** | `POST /api/admin/patients` | `GET /api/admin/patients`, `GET /api/admin/patients/:id` | `PUT/PATCH /api/admin/patients/:id` | `DELETE /api/admin/patients/:id` | `?q=` | Admin |

---

## 3. Setup Supabase PostgreSQL & Menjalankan Lokal

1. Buat project gratis di [Supabase](https://supabase.com).
2. Buka **SQL Editor** di Supabase → salin seluruh isi [database/schema.postgres.sql](database/schema.postgres.sql) → klik **Run**.
3. Ambil **Connection String** (Transaction/Session Pooler) di **Connect / Settings → Database**.
4. Salin `.env.example` menjadi `.env`, isi `DATABASE_URL` (atau `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`), `DB_SSL=true`, `DB_SSL_REJECT_UNAUTHORIZED=false`, serta kedua `JWT_*_SECRET`.
5. Jalankan:
   ```bash
   npm install
   npm run seed
   npm run dev
   ```
6. Buka:
   - Healthcheck: `http://localhost:3000/api/health`
   - **Swagger UI**: `http://localhost:3000/api-docs`

### Akun Demo (hasil `npm run seed`)
| Role | Email | Password |
|---|---|---|
| Pasien | `pasien@healthcare.local` | `Pasien12345` |
| Dokter | `budi.santoso@healthcare.local` | `Dokter12345` |
| Admin | `admin@healthcare.local` | `Admin12345` |

### Konfigurasi Vercel Environment Variables
- `DATABASE_URL` *(connection string Supabase Pooler)*
- `DB_SSL=true`
- `DB_SSL_REJECT_UNAUTHORIZED=false`
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` *(acak min. 32 karakter & berbeda)*
- `ACCESS_TOKEN_TTL=15m`, `REFRESH_TOKEN_DAYS=30`, `CORS_ORIGIN=*`
- *(Opsional untuk file upload persisten)*: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=medical-records`

---

## 4. Progress Mingguan (Weekly Progress)

Berikut adalah linimasa pengembangan backend **HealthCare Mobile API** (Pertemuan 9 – 16) berdasarkan riwayat `git commit` (**27 commit bertahap**):

### 📅 Pertemuan 9 — Inisialisasi & Skema Database Relasional
- **Setup Awal Backend & Skema SQL** ( `e204ddc` , `5a1594c` ): Setup proyek Node.js/Express, `.gitignore`, `.env.example`, skema awal InnoDB 11 tabel, koneksi pool, dan script seeding awal.

### 📅 Pertemuan 10 — Autentikasi JWT & RBAC
- **Keamanan Endpoint & Validasi** ( `1df8032` ): Middleware `authenticate` (JWT Access Token), `allowRoles` (RBAC Pasien, Dokter, Admin), `express-validator`, rotasi Refresh Token SHA-256, dan error handler global.

### 📅 Pertemuan 11 — Katalog, Profil & Janji Temu Transaksional
- **API Katalog & Booking** ( `33e43fe` , `a8dc22d` ): Endpoint `/api/users/me`, pencarian dokter/poliklinik, slot ketersediaan, dan booking janji temu transaksional anti double-booking.

### 📅 Pertemuan 12 — Rekam Medis, Berkas & Admin Awal
- **Rekam Medis & Master Data** ( `bd8ca3f` , `ee21097` ): CRUD rekam medis dengan RBAC ketat (Admin `403`), upload/download berkas `multer`, generator PDF resep digital, dan endpoint ringkasan Admin.

### 📅 Pertemuan 13 — Deployment Vercel & Penyesuaian Cloud DB
- **Serverless Vercel & Dokumentasi Awal** ( `ca4103c` , `817e57d` , `835daf5` ): Entrypoint `api/index.js`, `vercel.json`, dokumentasi awal, serta penyesuaian kompatibilitas foreign key & auto-increment cloud DB.

### 📅 Pertemuan 14 — Migrasi Penuh ke PostgreSQL (Supabase) & Sequelize ORM
- **Dependency & Skema PostgreSQL** ( `b47ef08` , `c4695f4` , `3b107c4` ): Migrasi paket ke `sequelize`, `pg`, `pg-hstore`, `bcrypt`, dan `swagger-ui-express`; pembuatan `database/schema.postgres.sql` dengan partial unique index anti double-booking dan triggers `updated_at`; koneksi pool Sequelize SSL (`src/config/database.js`).
- **Pemodelan 11 Entitas & Asosiasi Sequelize** ( `f46a38d` , `f9f6210` , `6098cd1` ): Implementasi model `Role`, `User`, `Patient`, `Polyclinic`, `Specialization`, `Doctor`, `DoctorSchedule`, `Appointment`, `MedicalRecord`, `MedicalRecordFile`, `RefreshToken`, serta relasi 1-to-1 dan 1-to-Many di `src/models/index.js`.

### 📅 Pertemuan 15 — Refactor Keamanan, Storage Cloud & CRUDS Lengkap (7 Fitur)
- **Storage, Error Handling, Auth & Catalog** ( `924e8a3` , `915400e` , `d0a9caa` , `830dba0` , `aaf4829` ): Adapter upload Supabase Storage + Multer `memoryStorage`, penanganan error PostgreSQL/Sequelize (`23505`, `23503`, `23514`), migrasi autentikasi ke Sequelize + **bcrypt**, dan endpoint detail dokter.
- **CRUDS Lengkap Janji Temu, Rekam Medis & Master Data** ( `92e1b23` , `554275f` , `fea9cb1` ): Penambahan reschedule & delete janji temu (`PUT/PATCH/DELETE`), soft-archive & pencarian rekam medis + hapus lampiran, serta **CRUDS lengkap** Admin untuk Poliklinik, Spesialisasi, Dokter, Jadwal Dokter, dan Pasien.

### 📅 Pertemuan 16 — Swagger OpenAPI 3.0, Seed Sequelize & Dokumentasi Final
- **Swagger UI (`/api-docs`) & Seeding ORM** ( `3bdc0c8` , `879860e` ): Spesifikasi OpenAPI 3.0 lengkap (`32` path, skema request/response, Bearer Auth) dengan Swagger UI CDN-backed yang stabil di Vercel (`/api-docs` & `/api-docs.json`), healthcheck koneksi PostgreSQL, dan migrasi `src/seed.js` ke Sequelize + `bcrypt`.
