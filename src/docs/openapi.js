const apiResponse = (dataSchema, messageExample = 'Berhasil.') => ({
  type: 'object',
  properties: {
    success: { type: 'boolean', example: true },
    message: { type: 'string', example: messageExample },
    data: dataSchema,
  },
});

const errorResponse = {
  type: 'object',
  properties: {
    success: { type: 'boolean', example: false },
    message: { type: 'string', example: 'Terjadi kesalahan atau akses ditolak.' },
  },
};

const bearer = [{ bearerAuth: [] }];

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'HealthCare Mobile REST API (PWS)',
    version: '2.0.0',
    description:
      'REST API layanan klinik **HealthCare Mobile** menggunakan **Node.js, Express.js, PostgreSQL (Supabase), Sequelize ORM, JWT (Access + Refresh Token), bcrypt, RBAC, dan Multer/Supabase Storage**.\n\n' +
      '### Cara Autentikasi di Swagger UI\n' +
      '1. Jalankan `POST /api/auth/login` dengan akun demo (mis. Pasien / Dokter / Admin).\n' +
      '2. Salin nilai `data.accessToken`.\n' +
      '3. Klik tombol **Authorize** di kanan atas, tempel token tersebut (tanpa menulis `Bearer `).\n\n' +
      '### Akun Demo\n' +
      '- Pasien: `pasien@healthcare.local` / `Pasien12345`\n' +
      '- Dokter: `budi.santoso@healthcare.local` / `Dokter12345`\n' +
      '- Admin: `admin@healthcare.local` / `Admin12345`',
  },
  servers: [
    { url: '/', description: 'Current Server (Otomatis Lokal / Vercel)' },
    { url: 'http://localhost:3000', description: 'Local Development' },
  ],
  tags: [
    { name: 'Health', description: 'Status server & koneksi database' },
    { name: 'Auth', description: 'Registrasi, Login, Refresh Token, dan Logout (JWT + bcrypt)' },
    { name: 'Users', description: 'Profil pengguna terautentikasi' },
    { name: 'Catalog', description: 'Poliklinik, Spesialisasi, Dokter, dan Ketersediaan Slot' },
    { name: 'Appointments', description: 'CRUDS Janji Temu Transaksional (anti double-booking)' },
    { name: 'Medical Records', description: 'CRUDS Rekam Medis, Berkas (Multer/Supabase), dan Resep PDF' },
    { name: 'Admin - Polyclinics', description: 'CRUDS Data Master Poliklinik (Admin)' },
    { name: 'Admin - Specializations', description: 'CRUDS Data Master Spesialisasi (Admin)' },
    { name: 'Admin - Doctors', description: 'CRUDS Data Master Dokter (Admin)' },
    { name: 'Admin - Schedules', description: 'CRUDS Jadwal Praktik Dokter (Admin)' },
    { name: 'Admin - Patients', description: 'CRUDS Data Pasien (Admin)' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Masukkan JWT Access Token (dari response login/register).',
      },
    },
    schemas: {
      ErrorResponse: errorResponse,
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          nama: { type: 'string', example: 'Randi Rozikin' },
          email: { type: 'string', example: 'pasien@healthcare.local' },
          nomorTelepon: { type: 'string', nullable: true, example: '081234567890' },
          role: { type: 'string', enum: ['Pasien', 'Dokter', 'Admin'] },
          statusAkun: { type: 'string', enum: ['Aktif', 'Nonaktif', 'Diblokir'] },
          idPatient: { type: 'integer', nullable: true },
          idDoctor: { type: 'integer', nullable: true },
          tanggalLahir: { type: 'string', format: 'date', nullable: true },
          alamat: { type: 'string', nullable: true },
          golonganDarah: { type: 'string', nullable: true, example: 'O' },
        },
      },
      Polyclinic: {
        type: 'object',
        properties: {
          idPolyclinic: { type: 'integer' },
          nama: { type: 'string', example: 'Poli Umum' },
          deskripsi: { type: 'string', nullable: true },
          statusAktif: { type: 'integer', example: 1 },
        },
      },
      Specialization: {
        type: 'object',
        properties: {
          idSpecialization: { type: 'integer' },
          nama: { type: 'string', example: 'Dokter Umum' },
          deskripsi: { type: 'string', nullable: true },
          statusAktif: { type: 'integer', example: 1 },
        },
      },
      Appointment: {
        type: 'object',
        properties: {
          idAppointment: { type: 'integer' },
          status: { type: 'string', enum: ['Menunggu', 'Dikonfirmasi', 'Selesai', 'Dibatalkan'] },
          tanggal: { type: 'string', format: 'date', example: '2026-12-30' },
          jamMulai: { type: 'string', example: '09:00' },
          jamSelesai: { type: 'string', example: '09:30' },
          keluhan: { type: 'string', example: 'Demam ringan sejak 2 hari.' },
          alasanBatal: { type: 'string', nullable: true },
          idRekamMedis: { type: 'integer', nullable: true },
        },
      },
      MedicalRecord: {
        type: 'object',
        properties: {
          idRecord: { type: 'integer' },
          idAppointment: { type: 'integer' },
          tanggalPemeriksaan: { type: 'string', format: 'date-time' },
          diagnosis: { type: 'string', example: 'ISPA ringan' },
          tindakan: { type: 'string', nullable: true },
          resep: { type: 'string', nullable: true },
          catatan: { type: 'string', nullable: true },
          aksesPasien: { type: 'boolean', example: true },
          isArchived: { type: 'boolean', example: false },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Cek status API & koneksi PostgreSQL',
        responses: {
          200: { description: 'API aktif', content: { 'application/json': { schema: apiResponse({ type: 'object' }) } } },
        },
      },
    },
    // Auth
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Registrasi akun pasien baru (password di-hash bcrypt)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nama', 'email', 'password'],
                properties: {
                  nama: { type: 'string', example: 'Budi Pasien' },
                  email: { type: 'string', format: 'email', example: 'budi.baru@healthcare.local' },
                  password: { type: 'string', minLength: 8, example: 'Password123' },
                  nomorTelepon: { type: 'string', example: '081234567899' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Registrasi berhasil' },
          400: { description: 'Input tidak valid', content: { 'application/json': { schema: errorResponse } } },
          409: { description: 'Email sudah terdaftar' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login & terbitkan JWT Access + Refresh Token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'pasien@healthcare.local' },
                  password: { type: 'string', example: 'Pasien12345' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Login berhasil',
            content: {
              'application/json': {
                schema: apiResponse({
                  type: 'object',
                  properties: {
                    accessToken: { type: 'string' },
                    refreshToken: { type: 'string' },
                    user: { $ref: '#/components/schemas/User' },
                  },
                }),
              },
            },
          },
          401: { description: 'Kredensial salah' },
        },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotasi Refresh Token & terbitkan Access Token baru',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['refreshToken'],
                properties: { refreshToken: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Token diperbarui' }, 401: { description: 'Refresh token tidak valid' } },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Logout & cabut Refresh Token',
        security: bearer,
        requestBody: {
          content: { 'application/json': { schema: { type: 'object', properties: { refreshToken: { type: 'string' } } } } },
        },
        responses: { 200: { description: 'Logout berhasil' } },
      },
    },
    // Users
    '/api/users/me': {
      get: { tags: ['Users'], summary: 'Ambil profil pengguna aktif', security: bearer, responses: { 200: { description: 'Profil dimuat' } } },
      patch: {
        tags: ['Users'],
        summary: 'Perbarui profil pengguna aktif',
        security: bearer,
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  nama: { type: 'string' },
                  nomorTelepon: { type: 'string' },
                  tanggalLahir: { type: 'string', format: 'date' },
                  alamat: { type: 'string' },
                  golonganDarah: { type: 'string', example: 'O' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Profil diperbarui' } },
      },
    },
    // Catalog
    '/api/catalog/polyclinics': {
      get: {
        tags: ['Catalog'],
        summary: 'Daftar & cari poliklinik aktif',
        security: bearer,
        parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }],
        responses: { 200: { description: 'Daftar poliklinik' } },
      },
    },
    '/api/catalog/specializations': {
      get: {
        tags: ['Catalog'],
        summary: 'Daftar & cari spesialisasi aktif',
        security: bearer,
        parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }],
        responses: { 200: { description: 'Daftar spesialisasi' } },
      },
    },
    '/api/catalog/doctors': {
      get: {
        tags: ['Catalog'],
        summary: 'Daftar & filter dokter aktif',
        security: bearer,
        parameters: [
          { name: 'idPolyclinic', in: 'query', schema: { type: 'integer' } },
          { name: 'idSpecialization', in: 'query', schema: { type: 'integer' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Daftar dokter' } },
      },
    },
    '/api/catalog/doctors/{id}': {
      get: {
        tags: ['Catalog'],
        summary: 'Detail dokter beserta jadwal praktik aktif',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detail dokter' }, 404: { description: 'Tidak ditemukan' } },
      },
    },
    '/api/catalog/doctors/{id}/availability': {
      get: {
        tags: ['Catalog'],
        summary: 'Slot waktu tersedia dokter pada tanggal tertentu',
        security: bearer,
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
          { name: 'tanggal', in: 'query', required: true, schema: { type: 'string', format: 'date', example: '2026-12-30' } },
        ],
        responses: { 200: { description: 'Daftar slot ketersediaan' } },
      },
    },
    // Appointments CRUDS
    '/api/appointments': {
      get: {
        tags: ['Appointments'],
        summary: 'Daftar & cari janji temu (scope otomatis sesuai role)',
        security: bearer,
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['Menunggu', 'Dikonfirmasi', 'Selesai', 'Dibatalkan'] } },
          { name: 'date', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } },
        ],
        responses: { 200: { description: 'Daftar janji temu' } },
      },
      post: {
        tags: ['Appointments'],
        summary: 'Buat janji temu baru (Pasien, transaksional anti double-booking)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['idDoctor', 'tanggal', 'jamMulai', 'keluhan'],
                properties: {
                  idDoctor: { type: 'integer', example: 1 },
                  tanggal: { type: 'string', format: 'date', example: '2026-12-30' },
                  jamMulai: { type: 'string', example: '09:00' },
                  keluhan: { type: 'string', example: 'Kontrol rutin dan sakit kepala.' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Janji temu dibuat' }, 409: { description: 'Slot sudah dipesan (SLOT_TERISI)' } },
      },
    },
    '/api/appointments/{id}': {
      get: {
        tags: ['Appointments'],
        summary: 'Detail janji temu',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detail janji temu' }, 403: { description: 'Ditolak' }, 404: { description: 'Tidak ditemukan' } },
      },
      put: {
        tags: ['Appointments'],
        summary: 'Ubah jadwal / keluhan janji temu (Pasien/Admin)',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  tanggal: { type: 'string', format: 'date' },
                  jamMulai: { type: 'string', example: '10:00' },
                  keluhan: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Janji temu diperbarui' }, 409: { description: 'Slot bentrok' } },
      },
      delete: {
        tags: ['Appointments'],
        summary: 'Batalkan / hapus lunak janji temu (Pasien/Admin)',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Janji temu dibatalkan' } },
      },
    },
    '/api/appointments/{id}/status': {
      patch: {
        tags: ['Appointments'],
        summary: 'Perbarui status janji temu (Dokter/Admin)',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: { status: { type: 'string', enum: ['Menunggu', 'Dikonfirmasi', 'Selesai', 'Dibatalkan'] } },
              },
            },
          },
        },
        responses: { 200: { description: 'Status diperbarui' } },
      },
    },
    '/api/appointments/{id}/cancel': {
      patch: {
        tags: ['Appointments'],
        summary: 'Batalkan janji temu dengan alasan (Pasien/Admin)',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { alasan: { type: 'string' } } } } } },
        responses: { 200: { description: 'Janji temu dibatalkan' } },
      },
    },
    // Medical Records CRUDS
    '/api/medical-records': {
      get: {
        tags: ['Medical Records'],
        summary: 'Daftar & cari rekam medis (Admin ditolak 403)',
        security: bearer,
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } },
        ],
        responses: { 200: { description: 'Daftar rekam medis' }, 403: { description: 'Admin tidak diizinkan' } },
      },
      post: {
        tags: ['Medical Records'],
        summary: 'Buat rekam medis baru (Dokter penanggung jawab)',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['idAppointment', 'tanggalPemeriksaan', 'diagnosis'],
                properties: {
                  idAppointment: { type: 'integer', example: 2 },
                  tanggalPemeriksaan: { type: 'string', format: 'date-time', example: '2026-12-30T09:00:00Z' },
                  diagnosis: { type: 'string', example: 'Flu musiman' },
                  tindakan: { type: 'string', example: 'Pemeriksaan fisik' },
                  resep: { type: 'string', example: 'Paracetamol 500mg 3x1' },
                  catatan: { type: 'string', example: 'Istirahat cukup' },
                  aksesPasien: { type: 'boolean', example: true },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Rekam medis tersimpan' }, 403: { description: 'Bukan dokter yang ditugaskan' } },
      },
    },
    '/api/medical-records/{id}': {
      get: {
        tags: ['Medical Records'],
        summary: 'Detail rekam medis & daftar lampiran',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detail rekam medis' }, 403: { description: 'Akses ditolak' } },
      },
      put: {
        tags: ['Medical Records'],
        summary: 'Perbarui rekam medis (Dokter penulis)',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  diagnosis: { type: 'string' },
                  tindakan: { type: 'string' },
                  resep: { type: 'string' },
                  catatan: { type: 'string' },
                  aksesPasien: { type: 'boolean' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Rekam medis diperbarui' } },
      },
      delete: {
        tags: ['Medical Records'],
        summary: 'Arsipkan / soft delete rekam medis (Dokter penulis)',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Rekam medis diarsipkan' } },
      },
    },
    '/api/medical-records/{id}/files': {
      post: {
        tags: ['Medical Records'],
        summary: 'Unggah lampiran pemeriksaan (Multer / Supabase Storage, maks 4 MB)',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  berkas: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Dokumen diunggah' } },
      },
    },
    '/api/medical-records/files/{fileId}/download': {
      get: {
        tags: ['Medical Records'],
        summary: 'Unduh lampiran pemeriksaan (terotorisasi)',
        security: bearer,
        parameters: [{ name: 'fileId', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Stream file biner' } },
      },
    },
    '/api/medical-records/files/{fileId}': {
      delete: {
        tags: ['Medical Records'],
        summary: 'Hapus lampiran pemeriksaan (Dokter penulis)',
        security: bearer,
        parameters: [{ name: 'fileId', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Lampiran dihapus' } },
      },
    },
    '/api/medical-records/{id}/resep': {
      get: {
        tags: ['Medical Records'],
        summary: 'Unduh resep digital dalam format PDF',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'application/pdf' } },
      },
    },
    // Admin Summary
    '/api/admin/ringkasan': {
      get: { tags: ['Admin - Polyclinics'], summary: 'Ringkasan statistik klinik harian (Admin)', security: bearer, responses: { 200: { description: 'Ringkasan klinik' } } },
    },
    // Admin Polyclinics CRUDS
    '/api/admin/polyclinics': {
      get: { tags: ['Admin - Polyclinics'], summary: 'Daftar & cari semua poliklinik', security: bearer, parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'OK' } } },
      post: {
        tags: ['Admin - Polyclinics'],
        summary: 'Tambah poliklinik',
        security: bearer,
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['nama'], properties: { nama: { type: 'string' }, deskripsi: { type: 'string' } } } } } },
        responses: { 201: { description: 'Poliklinik ditambahkan' } },
      },
    },
    '/api/admin/polyclinics/{id}': {
      get: { tags: ['Admin - Polyclinics'], summary: 'Detail poliklinik', security: bearer, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
      put: {
        tags: ['Admin - Polyclinics'],
        summary: 'Ubah poliklinik',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { nama: { type: 'string' }, deskripsi: { type: 'string' }, statusAktif: { type: 'boolean' } } } } } },
        responses: { 200: { description: 'OK' } },
      },
      delete: { tags: ['Admin - Polyclinics'], summary: 'Nonaktifkan poliklinik (soft delete)', security: bearer, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
    },
    // Admin Specializations CRUDS
    '/api/admin/specializations': {
      get: { tags: ['Admin - Specializations'], summary: 'Daftar & cari semua spesialisasi', security: bearer, parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'OK' } } },
      post: {
        tags: ['Admin - Specializations'],
        summary: 'Tambah spesialisasi',
        security: bearer,
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['nama'], properties: { nama: { type: 'string' }, deskripsi: { type: 'string' } } } } } },
        responses: { 201: { description: 'OK' } },
      },
    },
    '/api/admin/specializations/{id}': {
      get: { tags: ['Admin - Specializations'], summary: 'Detail spesialisasi', security: bearer, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
      put: {
        tags: ['Admin - Specializations'],
        summary: 'Ubah spesialisasi',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { nama: { type: 'string' }, deskripsi: { type: 'string' }, statusAktif: { type: 'boolean' } } } } } },
        responses: { 200: { description: 'OK' } },
      },
      delete: { tags: ['Admin - Specializations'], summary: 'Nonaktifkan spesialisasi (soft delete)', security: bearer, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
    },
    // Admin Doctors CRUDS
    '/api/admin/doctors': {
      get: { tags: ['Admin - Doctors'], summary: 'Daftar & cari semua dokter', security: bearer, parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'OK' } } },
      post: {
        tags: ['Admin - Doctors'],
        summary: 'Tambah akun & profil dokter baru',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nama', 'email', 'password', 'idPolyclinic', 'idSpecialization', 'nomorLisensi'],
                properties: {
                  nama: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8 },
                  nomorTelepon: { type: 'string' },
                  idPolyclinic: { type: 'integer' },
                  idSpecialization: { type: 'integer' },
                  nomorLisensi: { type: 'string' },
                  bio: { type: 'string' },
                  pengalamanTahun: { type: 'integer' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'OK' } },
      },
    },
    '/api/admin/doctors/{id}': {
      get: { tags: ['Admin - Doctors'], summary: 'Detail dokter (Admin)', security: bearer, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
      put: {
        tags: ['Admin - Doctors'],
        summary: 'Ubah profil & status dokter',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { nama: { type: 'string' }, nomorTelepon: { type: 'string' }, idPolyclinic: { type: 'integer' }, idSpecialization: { type: 'integer' }, bio: { type: 'string' }, pengalamanTahun: { type: 'integer' }, statusAktif: { type: 'boolean' } } } } } },
        responses: { 200: { description: 'OK' } },
      },
      delete: { tags: ['Admin - Doctors'], summary: 'Nonaktifkan dokter (soft delete)', security: bearer, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
    },
    // Admin Schedules CRUDS
    '/api/admin/schedules': {
      get: {
        tags: ['Admin - Schedules'],
        summary: 'Daftar & cari jadwal praktik dokter',
        security: bearer,
        parameters: [
          { name: 'idDoctor', in: 'query', schema: { type: 'integer' } },
          { name: 'hari', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 7 } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'OK' } },
      },
      post: {
        tags: ['Admin - Schedules'],
        summary: 'Tambah jadwal praktik dokter',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['idDoctor', 'hari', 'jamMulai', 'jamSelesai', 'durasiSlotMenit'],
                properties: {
                  idDoctor: { type: 'integer', example: 1 },
                  hari: { type: 'integer', example: 1 },
                  jamMulai: { type: 'string', example: '08:00' },
                  jamSelesai: { type: 'string', example: '12:00' },
                  durasiSlotMenit: { type: 'integer', example: 30 },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'OK' } },
      },
    },
    '/api/admin/schedules/{id}': {
      put: {
        tags: ['Admin - Schedules'],
        summary: 'Ubah jadwal dokter',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { hari: { type: 'integer' }, jamMulai: { type: 'string' }, jamSelesai: { type: 'string' }, durasiSlotMenit: { type: 'integer' }, statusAktif: { type: 'boolean' } } } } } },
        responses: { 200: { description: 'OK' } },
      },
      delete: { tags: ['Admin - Schedules'], summary: 'Nonaktifkan jadwal dokter (soft delete)', security: bearer, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
    },
    // Admin Patients CRUDS
    '/api/admin/patients': {
      get: { tags: ['Admin - Patients'], summary: 'Daftar & cari pasien', security: bearer, parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'OK' } } },
      post: {
        tags: ['Admin - Patients'],
        summary: 'Tambah akun pasien oleh Admin',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nama', 'email', 'password'],
                properties: {
                  nama: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8 },
                  nomorTelepon: { type: 'string' },
                  tanggalLahir: { type: 'string', format: 'date' },
                  alamat: { type: 'string' },
                  golonganDarah: { type: 'string', example: 'O' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'OK' } },
      },
    },
    '/api/admin/patients/{id}': {
      get: { tags: ['Admin - Patients'], summary: 'Detail pasien (Admin)', security: bearer, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
      put: {
        tags: ['Admin - Patients'],
        summary: 'Ubah data administratif pasien',
        security: bearer,
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { nama: { type: 'string' }, nomorTelepon: { type: 'string' }, statusAkun: { type: 'string', enum: ['Aktif', 'Nonaktif', 'Diblokir'] }, tanggalLahir: { type: 'string', format: 'date' }, alamat: { type: 'string' }, golonganDarah: { type: 'string' } } } } } },
        responses: { 200: { description: 'OK' } },
      },
      delete: { tags: ['Admin - Patients'], summary: 'Nonaktifkan akun pasien (soft delete)', security: bearer, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
    },
  },
};
