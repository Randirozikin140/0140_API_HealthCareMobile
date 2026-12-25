import argon2 from 'argon2';
import dotenv from 'dotenv';
import pool from './config/db.js';

dotenv.config();

async function seed() {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Roles (cek dulu agar tidak memicu alokasi AUTO_INCREMENT batch 30001 di TiDB)
    let [roleRows] = await conn.execute('SELECT id_role, nama_role FROM roles');
    const existingRoles = new Set(roleRows.map((r) => r.nama_role));
    for (const [idx, roleName] of ['Pasien', 'Dokter', 'Admin'].entries()) {
      if (!existingRoles.has(roleName)) {
        await conn.execute(
          'INSERT INTO roles (id_role, nama_role) VALUES (?, ?)',
          [idx + 1, roleName]
        );
      }
    }
    [roleRows] = await conn.execute('SELECT id_role, nama_role FROM roles');
    const roleMap = Object.fromEntries(roleRows.map((r) => [r.nama_role, r.id_role]));

    // Polyclinics
    const polyclinics = [
      ['Poli Umum', 'Pemeriksaan kesehatan umum, demam, flu, dan konsultasi awal.'],
      ['Poli Gigi', 'Perawatan kesehatan gigi dan mulut, tambal gigi, dan scaling.'],
      ['Poli Anak', 'Konsultasi tumbuh kembang anak, imunisasi, dan pemeriksaan pediatri.'],
      ['Poli Penyakit Dalam', 'Penanganan diabetes, hipertensi, kolesterol, dan penyakit kronis.'],
      ['Poli Jantung', 'Konsultasi kardiologi, skrining jantung, dan tekanan darah.'],
      ['Poli Kulit', 'Perawatan dermatologi, alergi kulit, dan konsultasi estetik medis.'],
    ];
    for (const [nama, deskripsi] of polyclinics) {
      await conn.execute(
        `INSERT INTO polyclinics (nama, deskripsi, status_aktif) VALUES (?, ?, 1)
         ON DUPLICATE KEY UPDATE deskripsi = VALUES(deskripsi), status_aktif = 1`,
        [nama, deskripsi]
      );
    }
    const [poliRows] = await conn.execute('SELECT id_polyclinic, nama FROM polyclinics');
    const poliMap = Object.fromEntries(poliRows.map((p) => [p.nama, p.id_polyclinic]));

    // Specializations
    const specializations = [
      ['Dokter Umum', 'Pelayanan medis dasar dan pencegahan penyakit.'],
      ['Dokter Gigi', 'Kesehatan gigi, gusi, dan rongga mulut.'],
      ['Spesialis Anak', 'Kesehatan bayi, anak, dan remaja (Sp.A).'],
      ['Penyakit Dalam', 'Diagnosis dan terapi organ dalam dewasa (Sp.PD).'],
      ['Kardiologi', 'Spesialis jantung dan pembuluh darah (Sp.JP).'],
      ['Dermatologi', 'Spesialis kulit dan kelamin (Sp.KK).'],
    ];
    for (const [nama, deskripsi] of specializations) {
      await conn.execute(
        `INSERT INTO specializations (nama, deskripsi) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE deskripsi = VALUES(deskripsi)`,
        [nama, deskripsi]
      );
    }
    const [specRows] = await conn.execute('SELECT id_specialization, nama FROM specializations');
    const specMap = Object.fromEntries(specRows.map((s) => [s.nama, s.id_specialization]));

    // Demo accounts (Argon2id)
    const adminHash = await argon2.hash('Admin12345', { type: argon2.argon2id });
    const doctorHash = await argon2.hash('Dokter12345', { type: argon2.argon2id });
    const patientHash = await argon2.hash('Pasien12345', { type: argon2.argon2id });

    async function upsertUser(roleName, nama, email, hash, telepon) {
      await conn.execute(
        `INSERT INTO users (id_role, nama, email, password_hash, nomor_telepon, status_akun)
         VALUES (?, ?, ?, ?, ?, 'Aktif')
         ON DUPLICATE KEY UPDATE nama = VALUES(nama), password_hash = VALUES(password_hash), nomor_telepon = VALUES(nomor_telepon)`,
        [roleMap[roleName], nama, email, hash, telepon]
      );
      const [u] = await conn.execute('SELECT id_user FROM users WHERE email = ?', [email]);
      return u[0].id_user;
    }

    // Admin
    await upsertUser('Admin', 'Rina Admin Klinik', 'admin@healthcare.local', adminHash, '081100000001');

    // Patient
    const patientUserId = await upsertUser('Pasien', 'Randi Rozikin', 'pasien@healthcare.local', patientHash, '081234567890');
    await conn.execute(
      `INSERT INTO patients (id_user, tanggal_lahir, alamat, golongan_darah)
       VALUES (?, '2003-05-14', 'Jl. Brawijaya No. 12, Yogyakarta', 'O')
       ON DUPLICATE KEY UPDATE alamat = VALUES(alamat), golongan_darah = VALUES(golongan_darah)`,
      [patientUserId]
    );
    const [patRows] = await conn.execute('SELECT id_patient FROM patients WHERE id_user = ?', [patientUserId]);
    const idPatient = patRows[0].id_patient;

    // Doctors
    const doctorSeeds = [
      {
        nama: 'dr. Budi Santoso',
        email: 'budi.santoso@healthcare.local',
        telepon: '081298765432',
        poli: 'Poli Umum',
        spec: 'Dokter Umum',
        lisensi: 'STR-31012026-001',
        bio: 'Dokter umum berpengalaman lebih dari 8 tahun dalam layanan primer, pemeriksaan kesehatan rutin, dan edukasi gaya hidup sehat.',
        pengalaman: 8,
      },
      {
        nama: 'dr. Siti Rahma, Sp.A',
        email: 'siti.rahma@healthcare.local',
        telepon: '081298765433',
        poli: 'Poli Anak',
        spec: 'Spesialis Anak',
        lisensi: 'STR-31012026-002',
        bio: 'Spesialis anak yang berfokus pada pemantauan tumbuh kembang, imunisasi dasar, dan penanganan infeksi anak secara ramah.',
        pengalaman: 10,
      },
      {
        nama: 'drg. Hendra Wijaya',
        email: 'hendra.wijaya@healthcare.local',
        telepon: '081298765434',
        poli: 'Poli Gigi',
        spec: 'Dokter Gigi',
        lisensi: 'STR-31012026-003',
        bio: 'Dokter gigi umum dengan keahlian perawatan konservasi gigi, pembersihan karang gigi, dan perawatan gusi preventif.',
        pengalaman: 6,
      },
      {
        nama: 'dr. Nadia Putri, Sp.JP',
        email: 'nadia.putri@healthcare.local',
        telepon: '081298765435',
        poli: 'Poli Jantung',
        spec: 'Kardiologi',
        lisensi: 'STR-31012026-004',
        bio: 'Spesialis jantung dan pembuluh darah yang menangani konsultasi hipertensi, skrining EKG, dan kesehatan kardiovaskular.',
        pengalaman: 11,
      },
    ];

    const doctorIds = [];
    for (const d of doctorSeeds) {
      const uid = await upsertUser('Dokter', d.nama, d.email, doctorHash, d.telepon);
      await conn.execute(
        `INSERT INTO doctors (id_user, id_polyclinic, id_specialization, nomor_lisensi, bio, pengalaman_tahun, status_aktif)
         VALUES (?, ?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE
           id_polyclinic = VALUES(id_polyclinic),
           id_specialization = VALUES(id_specialization),
           bio = VALUES(bio),
           pengalaman_tahun = VALUES(pengalaman_tahun),
           status_aktif = 1`,
        [uid, poliMap[d.poli], specMap[d.spec], d.lisensi, d.bio, d.pengalaman]
      );
      const [dr] = await conn.execute('SELECT id_doctor FROM doctors WHERE id_user = ?', [uid]);
      const idDoctor = dr[0].id_doctor;
      doctorIds.push(idDoctor);

      // Schedules Senin-Sabtu (1-6) with 30-min slots: Pagi 08:00-12:00, Siang/Sore 13:00-17:00
      const [existingSched] = await conn.execute('SELECT COUNT(*) AS cnt FROM doctor_schedules WHERE id_doctor = ?', [idDoctor]);
      if (existingSched[0].cnt === 0) {
        for (let hari = 1; hari <= 6; hari++) {
          await conn.execute(
            `INSERT INTO doctor_schedules (id_doctor, hari, jam_mulai, jam_selesai, durasi_slot_menit, status_aktif)
             VALUES (?, ?, '08:00:00', '12:00:00', 30, 1), (?, ?, '13:00:00', '17:00:00', 30, 1)`,
            [idDoctor, hari, idDoctor, hari]
          );
        }
      }
    }

    // Seed sample completed appointment + medical record if none exists
    const [existingAppt] = await conn.execute('SELECT COUNT(*) AS cnt FROM appointments WHERE id_patient = ?', [idPatient]);
    if (existingAppt[0].cnt === 0 && doctorIds.length > 0) {
      const today = new Date();
      const fmt = (d) => d.toISOString().slice(0, 10);
      const yesterday = new Date(today.getTime() - 86400000);
      const tomorrow = new Date(today.getTime() + 86400000);

      const [doneAppt] = await conn.execute(
        `INSERT INTO appointments (id_patient, id_doctor, tanggal, jam_mulai, jam_selesai, keluhan, status)
         VALUES (?, ?, ?, '09:00:00', '09:30:00', 'Demam ringan sejak 2 hari dan batuk kering.', 'Selesai')`,
        [idPatient, doctorIds[0], fmt(yesterday)]
      );
      await conn.execute(
        `INSERT INTO medical_records (id_appointment, tanggal_pemeriksaan, diagnosis, tindakan, resep, catatan, akses_pasien)
         VALUES (?, ?, 'ISPA ringan (Infeksi Saluran Pernapasan Akut)', 'Pemeriksaan tanda vital dan auskultasi paru. Kondisi stabil.',
                 '1. Paracetamol 500 mg — 3x1 tablet bila demam\n2. Ambroxol 30 mg — 3x1 tablet sesudah makan\n3. Vitamin C 500 mg — 1x1 tablet',
                 'Perbanyak minum air hangat dan istirahat cukup. Kembali kontrol bila demam > 3 hari.', 1)`,
        [doneAppt.insertId, `${fmt(yesterday)} 09:10:00`]
      );

      await conn.execute(
        `INSERT INTO appointments (id_patient, id_doctor, tanggal, jam_mulai, jam_selesai, keluhan, status)
         VALUES (?, ?, ?, '10:00:00', '10:30:00', 'Pemeriksaan gigi berkala dan scaling.', 'Dikonfirmasi')`,
        [idPatient, doctorIds[2], fmt(tomorrow)]
      );
    }

    await conn.commit();
    console.log('Seed HealthCare Mobile berhasil dijalankan!');
    console.log('Akun demo:');
    console.log('  Pasien : pasien@healthcare.local / Pasien12345');
    console.log('  Dokter : budi.santoso@healthcare.local / Dokter12345');
    console.log('  Admin  : admin@healthcare.local / Admin12345');
  } catch (err) {
    await conn.rollback();
    console.error('Seed gagal:', err);
    process.exitCode = 1;
  } finally {
    conn.release();
    await pool.end();
  }
}

seed();
