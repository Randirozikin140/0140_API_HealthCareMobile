## Endpoint starter
- POST `/api/auth/register` — registrasi pasien.
- POST `/api/auth/login` — login; mengembalikan access + refresh token.
- POST `/api/auth/refresh` — rotasi refresh token.
- POST `/api/auth/logout` — pencabutan refresh token (Bearer access token).
- POST `/api/appointments` — pasien membuat booking.
- GET `/api/appointments` — daftar sesuai role (admin seluruh data, dokter tugasnya, pasien miliknya).
- PATCH `/api/appointments/:id/cancel` — pasien membatalkan miliknya; admin dapat membatalkan.
- GET `/api/medical-records` — daftar rekam medis sesuai relasi pasien/dokter.
- POST `/api/medical-records` — dokter membuat rekam medis untuk appointment yang ditugaskan.
- POST `/api/medical-records/:id/files` — dokter mengunggah PDF/JPG/PNG.
- GET `/api/medical-records/files/:fileId/download` — pasien pemilik atau dokter penanggung jawab mengunduh file.

Contoh request booking:
```json
{"id_doctor":1,"tanggal":"2026-12-10","jam_mulai":"09:00","keluhan":"Demam sejak kemarin"}
```
Contoh request rekam medis:
```json
{"id_appointment":1,"tanggal_pemeriksaan":"2026-12-10T09:15:00","diagnosis":"...","tindakan":"...","resep":"...","catatan":"..."}
```
