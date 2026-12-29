import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import {
  sequelize,
  Role,
  User,
  Patient,
  Polyclinic,
  Specialization,
  Doctor,
  DoctorSchedule,
  Appointment,
  MedicalRecord,
} from './models/index.js';

dotenv.config();

async function seed() {
  try {
    await sequelize.authenticate();

    const result = await sequelize.transaction(async (t) => {
      // Roles
      const roleMap = {};
      for (const nama_role of ['Pasien', 'Dokter', 'Admin']) {
        const [role] = await Role.findOrCreate({
          where: { nama_role },
          defaults: { nama_role },
          transaction: t,
        });
        roleMap[nama_role] = role.id_role;
      }

      // Polyclinics
      const polyData = [
        ['Poli Umum', 'Pemeriksaan kesehatan umum, demam, flu, dan konsultasi awal.'],
        ['Poli Gigi', 'Perawatan kesehatan gigi dan mulut, tambal gigi, dan scaling.'],
        ['Poli Anak', 'Konsultasi tumbuh kembang anak, imunisasi, dan pemeriksaan pediatri.'],
        ['Poli Penyakit Dalam', 'Penanganan diabetes, hipertensi, kolesterol, dan penyakit kronis.'],
        ['Poli Jantung', 'Konsultasi kardiologi, skrining jantung, dan tekanan darah.'],
        ['Poli Kulit', 'Perawatan dermatologi, alergi kulit, dan konsultasi estetik medis.'],
      ];
      const poliMap = {};
      for (const [nama, deskripsi] of polyData) {
        const [p] = await Polyclinic.findOrCreate({
          where: { nama },
          defaults: { nama, deskripsi, status_aktif: true },
          transaction: t,
        });
        poliMap[nama] = p.id_polyclinic;
      }

      // Specializations
      const specData = [
        ['Dokter Umum', 'Pelayanan medis dasar dan pencegahan penyakit.'],
        ['Dokter Gigi', 'Kesehatan gigi, gusi, dan rongga mulut.'],
        ['Spesialis Anak', 'Kesehatan bayi, anak, dan remaja (Sp.A).'],
        ['Penyakit Dalam', 'Diagnosis dan terapi organ dalam dewasa (Sp.PD).'],
        ['Kardiologi', 'Spesialis jantung dan pembuluh darah (Sp.JP).'],
        ['Dermatologi', 'Spesialis kulit dan kelamin (Sp.KK).'],
      ];
      const specMap = {};
      for (const [nama, deskripsi] of specData) {
        const [s] = await Specialization.findOrCreate({
          where: { nama },
          defaults: { nama, deskripsi, status_aktif: true },
          transaction: t,
        });
        specMap[nama] = s.id_specialization;
      }

      const [adminHash, doctorHash, patientHash] = await Promise.all([
        bcrypt.hash('Admin12345', 10),
        bcrypt.hash('Dokter12345', 10),
        bcrypt.hash('Pasien12345', 10),
      ]);

      async function upsertUser(roleName, nama, email, hash, telepon) {
        const [user, created] = await User.findOrCreate({
          where: { email },
          defaults: {
            id_role: roleMap[roleName],
            nama,
            email,
            password_hash: hash,
            nomor_telepon: telepon,
            status_akun: 'Aktif',
          },
          transaction: t,
        });
        if (!created) {
          await user.update({ nama, password_hash: hash, nomor_telepon: telepon, status_akun: 'Aktif' }, { transaction: t });
        }
        return user;
      }

      // Admin
      await upsertUser('Admin', 'Rina Admin Klinik', 'admin@healthcare.local', adminHash, '081100000001');

      // Patient
      const patientUser = await upsertUser('Pasien', 'Randi Rozikin', 'pasien@healthcare.local', patientHash, '081234567890');
      const [patient] = await Patient.findOrCreate({
        where: { id_user: patientUser.id_user },
        defaults: {
          id_user: patientUser.id_user,
          tanggal_lahir: '2003-05-14',
          alamat: 'Jl. Brawijaya No. 12, Yogyakarta',
          golongan_darah: 'O',
        },
        transaction: t,
      });

      // Doctors
      const doctorSeeds = [
        {
          nama: 'dr. Budi Santoso',
          email: 'budi.santoso@healthcare.local',
          telepon: '081298765432',
          poli: 'Poli Umum',
          spec: 'Dokter Umum',
          lisensi: 'STR-31012026-001',
          bio: 'Dokter umum berpengalaman lebih dari 8 tahun dalam layanan primer dan edukasi gaya hidup sehat.',
          pengalaman: 8,
        },
        {
          nama: 'dr. Siti Rahma, Sp.A',
          email: 'siti.rahma@healthcare.local',
          telepon: '081298765433',
          poli: 'Poli Anak',
          spec: 'Spesialis Anak',
          lisensi: 'STR-31012026-002',
          bio: 'Spesialis anak yang berfokus pada tumbuh kembang, imunisasi dasar, dan pemeriksaan pediatri.',
          pengalaman: 10,
        },
        {
          nama: 'drg. Hendra Wijaya',
          email: 'hendra.wijaya@healthcare.local',
          telepon: '081298765434',
          poli: 'Poli Gigi',
          spec: 'Dokter Gigi',
          lisensi: 'STR-31012026-003',
          bio: 'Dokter gigi umum dengan keahlian konservasi gigi, scaling, dan perawatan gusi preventif.',
          pengalaman: 6,
        },
        {
          nama: 'dr. Nadia Putri, Sp.JP',
          email: 'nadia.putri@healthcare.local',
          telepon: '081298765435',
          poli: 'Poli Jantung',
          spec: 'Kardiologi',
          lisensi: 'STR-31012026-004',
          bio: 'Spesialis jantung dan pembuluh darah untuk skrining hipertensi dan kesehatan kardiovaskular.',
          pengalaman: 11,
        },
      ];

      const doctorIds = [];
      for (const d of doctorSeeds) {
        const u = await upsertUser('Dokter', d.nama, d.email, doctorHash, d.telepon);
        const [doc, created] = await Doctor.findOrCreate({
          where: { id_user: u.id_user },
          defaults: {
            id_user: u.id_user,
            id_polyclinic: poliMap[d.poli],
            id_specialization: specMap[d.spec],
            nomor_lisensi: d.lisensi,
            bio: d.bio,
            pengalaman_tahun: d.pengalaman,
            status_aktif: true,
          },
          transaction: t,
        });
        if (!created) {
          await doc.update(
            {
              id_polyclinic: poliMap[d.poli],
              id_specialization: specMap[d.spec],
              bio: d.bio,
              pengalaman_tahun: d.pengalaman,
              status_aktif: true,
            },
            { transaction: t }
          );
        }
        doctorIds.push(doc.id_doctor);

        const schedCount = await DoctorSchedule.count({ where: { id_doctor: doc.id_doctor }, transaction: t });
        if (schedCount === 0) {
          const rows = [];
          for (let hari = 1; hari <= 6; hari++) {
            rows.push(
              { id_doctor: doc.id_doctor, hari, jam_mulai: '08:00:00', jam_selesai: '12:00:00', durasi_slot_menit: 30, status_aktif: true },
              { id_doctor: doc.id_doctor, hari, jam_mulai: '13:00:00', jam_selesai: '17:00:00', durasi_slot_menit: 30, status_aktif: true }
            );
          }
          await DoctorSchedule.bulkCreate(rows, { transaction: t });
        }
      }

      // Sample completed appointment + medical record
      const apptCount = await Appointment.count({ where: { id_patient: patient.id_patient }, transaction: t });
      if (apptCount === 0 && doctorIds.length > 0) {
        const now = new Date();
        const fmt = (d) => d.toISOString().slice(0, 10);
        const yesterday = new Date(now.getTime() - 86400000);
        const tomorrow = new Date(now.getTime() + 86400000);

        const doneAppt = await Appointment.create(
          {
            id_patient: patient.id_patient,
            id_doctor: doctorIds[0],
            tanggal: fmt(yesterday),
            jam_mulai: '09:00:00',
            jam_selesai: '09:30:00',
            keluhan: 'Demam ringan sejak 2 hari dan batuk kering.',
            status: 'Selesai',
          },
          { transaction: t }
        );
        await MedicalRecord.create(
          {
            id_appointment: doneAppt.id_appointment,
            tanggal_pemeriksaan: new Date(`${fmt(yesterday)}T09:10:00Z`),
            diagnosis: 'ISPA ringan (Infeksi Saluran Pernapasan Akut)',
            tindakan: 'Pemeriksaan tanda vital dan auskultasi paru. Kondisi stabil.',
            resep: '1. Paracetamol 500 mg — 3x1 tablet bila demam\n2. Ambroxol 30 mg — 3x1 tablet sesudah makan\n3. Vitamin C 500 mg — 1x1 tablet',
            catatan: 'Perbanyak minum air hangat dan istirahat cukup.',
            akses_pasien: true,
          },
          { transaction: t }
        );

        await Appointment.create(
          {
            id_patient: patient.id_patient,
            id_doctor: doctorIds[2],
            tanggal: fmt(tomorrow),
            jam_mulai: '10:00:00',
            jam_selesai: '10:30:00',
            keluhan: 'Pemeriksaan gigi berkala dan scaling.',
            status: 'Dikonfirmasi',
          },
          { transaction: t }
        );
      }

      return { doctorCount: doctorIds.length };
    });

    console.log(`Seed PostgreSQL/Supabase berhasil! (${result.doctorCount} dokter aktif)`);
    console.log('Akun demo:');
    console.log('  Pasien : pasien@healthcare.local / Pasien12345');
    console.log('  Dokter : budi.santoso@healthcare.local / Dokter12345');
    console.log('  Admin  : admin@healthcare.local / Admin12345');
  } catch (err) {
    console.error('Seed gagal:', err);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seed();
