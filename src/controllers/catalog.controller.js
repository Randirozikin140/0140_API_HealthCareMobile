import pool from '../config/db.js';

const dayOfWeek = (date) => {
  const d = new Date(`${date}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
};

const toMinutes = (hhmmss) => {
  const [h, m] = hhmmss.split(':').map(Number);
  return h * 60 + m;
};

const fromMinutes = (mins) => {
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return `${h}:${m}`;
};

export async function listPolyclinics(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT id_polyclinic AS idPolyclinic, nama, deskripsi
       FROM polyclinics
       WHERE status_aktif = 1
       ORDER BY nama ASC`
    );
    res.json({ success: true, message: 'Daftar poliklinik dimuat.', data: rows });
  } catch (e) { next(e); }
}

export async function listSpecializations(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT id_specialization AS idSpecialization, nama, deskripsi
       FROM specializations
       ORDER BY nama ASC`
    );
    res.json({ success: true, message: 'Daftar spesialisasi dimuat.', data: rows });
  } catch (e) { next(e); }
}

export async function listDoctors(req, res, next) {
  try {
    const { idPolyclinic, idSpecialization, q } = req.query;
    const where = ['d.status_aktif = 1', 'p.status_aktif = 1', "u.status_akun = 'Aktif'"];
    const params = [];

    if (idPolyclinic) {
      where.push('d.id_polyclinic = ?');
      params.push(Number(idPolyclinic));
    }
    if (idSpecialization) {
      where.push('d.id_specialization = ?');
      params.push(Number(idSpecialization));
    }
    if (q && String(q).trim().length > 0) {
      const like = `%${String(q).trim()}%`;
      where.push('(u.nama LIKE ? OR p.nama LIKE ? OR s.nama LIKE ?)');
      params.push(like, like, like);
    }

    const [rows] = await pool.execute(
      `SELECT d.id_doctor, u.nama, d.nomor_lisensi, d.bio, d.pengalaman_tahun,
              p.id_polyclinic, p.nama AS nama_poli,
              s.id_specialization, s.nama AS nama_spec
       FROM doctors d
       JOIN users u ON u.id_user = d.id_user
       JOIN polyclinics p ON p.id_polyclinic = d.id_polyclinic
       JOIN specializations s ON s.id_specialization = d.id_specialization
       WHERE ${where.join(' AND ')}
       ORDER BY u.nama ASC`,
      params
    );

    const data = rows.map((r) => ({
      idDoctor: r.id_doctor,
      nama: r.nama,
      nomorLisensi: r.nomor_lisensi,
      bio: r.bio,
      pengalamanTahun: r.pengalaman_tahun,
      poliklinik: { idPolyclinic: r.id_polyclinic, nama: r.nama_poli },
      spesialisasi: { idSpecialization: r.id_specialization, nama: r.nama_spec },
    }));
    res.json({ success: true, message: 'Daftar dokter dimuat.', data });
  } catch (e) { next(e); }
}

export async function getDoctorAvailability(req, res, next) {
  try {
    const idDoctor = Number(req.params.id);
    const { tanggal } = req.query;
    const hari = dayOfWeek(tanggal);

    const [schedules] = await pool.execute(
      `SELECT ds.jam_mulai, ds.jam_selesai, ds.durasi_slot_menit
       FROM doctor_schedules ds
       JOIN doctors d ON d.id_doctor = ds.id_doctor
       WHERE ds.id_doctor = ? AND ds.hari = ? AND ds.status_aktif = 1 AND d.status_aktif = 1
       ORDER BY ds.jam_mulai ASC`,
      [idDoctor, hari]
    );

    const [booked] = await pool.execute(
      `SELECT jam_mulai
       FROM appointments
       WHERE id_doctor = ? AND tanggal = ? AND status <> 'Dibatalkan'`,
      [idDoctor, tanggal]
    );
    const bookedSet = new Set(booked.map((b) => String(b.jam_mulai).slice(0, 5)));

    const now = new Date();
    const todayIso = new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 10);
    const nowMinutes = new Date(now.getTime() + 7 * 3600000).getUTCHours() * 60 +
      new Date(now.getTime() + 7 * 3600000).getUTCMinutes();

    const slots = [];
    for (const s of schedules) {
      let cur = toMinutes(s.jam_mulai);
      const end = toMinutes(s.jam_selesai);
      const step = Number(s.durasi_slot_menit);
      while (cur + step <= end) {
        const jamMulai = fromMinutes(cur);
        const jamSelesai = fromMinutes(cur + step);
        const isPast = tanggal < todayIso || (tanggal === todayIso && cur <= nowMinutes);
        slots.push({
          jamMulai,
          jamSelesai,
          tersedia: !bookedSet.has(jamMulai) && !isPast,
        });
        cur += step;
      }
    }

    res.json({
      success: true,
      message: 'Jadwal dokter dimuat.',
      data: { idDoctor, tanggal, slots },
    });
  } catch (e) { next(e); }
}
