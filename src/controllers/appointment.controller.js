import pool from '../config/db.js';

const dayOfWeek = (date) => {
  const d = new Date(`${date}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
};

function mapAppointmentDto(r) {
  return {
    idAppointment: r.id_appointment,
    status: r.status,
    tanggal: String(r.tanggal).slice(0, 10),
    jamMulai: String(r.jam_mulai).slice(0, 5),
    jamSelesai: String(r.jam_selesai).slice(0, 5),
    keluhan: r.keluhan,
    alasanBatal: r.alasan_batal || null,
    pasien: { idPatient: r.id_patient, nama: r.nama_pasien },
    dokter: {
      idDoctor: r.id_doctor,
      nama: r.nama_dokter,
      namaPoliklinik: r.nama_poliklinik,
      namaSpesialisasi: r.nama_spesialisasi,
    },
    idRekamMedis: r.id_record || null,
  };
}

async function fetchAppointmentDto(conn, idAppointment) {
  const [rows] = await conn.execute(
    `SELECT a.*, p.id_patient, pu.nama AS nama_pasien,
            du.nama AS nama_dokter, poli.nama AS nama_poliklinik,
            spec.nama AS nama_spesialisasi, mr.id_record
     FROM appointments a
     JOIN patients p ON p.id_patient = a.id_patient
     JOIN users pu ON pu.id_user = p.id_user
     JOIN doctors d ON d.id_doctor = a.id_doctor
     JOIN users du ON du.id_user = d.id_user
     JOIN polyclinics poli ON poli.id_polyclinic = d.id_polyclinic
     JOIN specializations spec ON spec.id_specialization = d.id_specialization
     LEFT JOIN medical_records mr ON mr.id_appointment = a.id_appointment
     WHERE a.id_appointment = ? LIMIT 1`,
    [idAppointment]
  );
  return rows[0] ? mapAppointmentDto(rows[0]) : null;
}

export async function createAppointment(req, res, next) {
  const idDoctor = Number(req.body.idDoctor ?? req.body.id_doctor);
  const tanggal = req.body.tanggal;
  const jamMulaiRaw = String(req.body.jamMulai ?? req.body.jam_mulai);
  const jamMulai = jamMulaiRaw.length === 5 ? `${jamMulaiRaw}:00` : jamMulaiRaw;
  const keluhan = req.body.keluhan;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [patientRows] = await conn.execute('SELECT id_patient FROM patients WHERE id_user = ?', [req.user.id_user]);
    if (!patientRows.length) {
      await conn.rollback();
      return res.status(403).json({ success: false, message: 'Profil pasien tidak ditemukan.' });
    }
    const idPatient = patientRows[0].id_patient;

    const [doctorRows] = await conn.execute(
      `SELECT d.id_doctor, ds.jam_mulai AS schedule_start, ds.jam_selesai AS schedule_end,
              ds.durasi_slot_menit, ds.hari
       FROM doctors d
       JOIN doctor_schedules ds ON ds.id_doctor = d.id_doctor
       WHERE d.id_doctor = ? AND d.status_aktif = 1 AND ds.status_aktif = 1 AND ds.hari = ?
       FOR UPDATE`,
      [idDoctor, dayOfWeek(tanggal)]
    );

    const [hs, ms] = jamMulai.split(':').map(Number);
    const requested = hs * 60 + ms;
    const slot = doctorRows.find((s) => {
      const [h1, m1] = s.schedule_start.split(':').map(Number);
      const [h2, m2] = s.schedule_end.split(':').map(Number);
      const start = h1 * 60 + m1;
      const end = h2 * 60 + m2;
      return requested >= start && requested + s.durasi_slot_menit <= end &&
        (requested - start) % s.durasi_slot_menit === 0;
    });

    if (!slot) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Slot tidak sesuai jadwal praktik dokter.' });
    }

    const jamSelesai = new Date(Date.UTC(2000, 0, 1, hs, ms + Number(slot.durasi_slot_menit)))
      .toISOString()
      .slice(11, 19);

    // Cek bentrok waktu pasien sendiri
    const [patientClash] = await conn.execute(
      `SELECT id_appointment FROM appointments
       WHERE id_patient = ? AND tanggal = ? AND jam_mulai = ? AND status <> 'Dibatalkan' LIMIT 1`,
      [idPatient, tanggal, jamMulai]
    );
    if (patientClash.length) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        code: 'PASIEN_BENTROK',
        message: 'Anda sudah memiliki janji temu aktif pada tanggal dan jam yang sama.',
      });
    }

    const [result] = await conn.execute(
      `INSERT INTO appointments (id_patient, id_doctor, tanggal, jam_mulai, jam_selesai, keluhan, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Menunggu')`,
      [idPatient, idDoctor, tanggal, jamMulai, jamSelesai, keluhan.trim()]
    );
    const dto = await fetchAppointmentDto(conn, result.insertId);
    await conn.commit();
    res.status(201).json({ success: true, message: 'Janji temu berhasil dibuat.', data: dto });
  } catch (e) {
    await conn.rollback();
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        code: 'SLOT_TERISI',
        message: 'Slot sudah dipesan pasien lain. Silakan pilih slot waktu lainnya.',
      });
    }
    next(e);
  } finally {
    conn.release();
  }
}

export async function listAppointments(req, res, next) {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit || 50), 1), 100);
    const where = [];
    const params = [];

    if (req.user.role === 'Pasien') {
      where.push('p.id_user = ?');
      params.push(req.user.id_user);
    } else if (req.user.role === 'Dokter') {
      where.push('d.id_user = ?');
      params.push(req.user.id_user);
    }
    if (req.query.status) {
      where.push('a.status = ?');
      params.push(String(req.query.status));
    }
    if (req.query.date) {
      where.push('a.tanggal = ?');
      params.push(String(req.query.date));
    }
    if (req.query.q) {
      const like = `%${String(req.query.q).trim()}%`;
      where.push('(du.nama LIKE ? OR pu.nama LIKE ? OR poli.nama LIKE ? OR a.keluhan LIKE ?)');
      params.push(like, like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows] = await pool.execute(
      `SELECT a.*, p.id_patient, pu.nama AS nama_pasien,
              du.nama AS nama_dokter, poli.nama AS nama_poliklinik,
              spec.nama AS nama_spesialisasi, mr.id_record
       FROM appointments a
       JOIN patients p ON p.id_patient = a.id_patient
       JOIN users pu ON pu.id_user = p.id_user
       JOIN doctors d ON d.id_doctor = a.id_doctor
       JOIN users du ON du.id_user = d.id_user
       JOIN polyclinics poli ON poli.id_polyclinic = d.id_polyclinic
       JOIN specializations spec ON spec.id_specialization = d.id_specialization
       LEFT JOIN medical_records mr ON mr.id_appointment = a.id_appointment
       ${whereSql}
       ORDER BY a.tanggal DESC, a.jam_mulai DESC
       LIMIT ${limit}`,
      params
    );
    res.json({
      success: true,
      message: 'Daftar janji temu dimuat.',
      data: { items: rows.map(mapAppointmentDto), limit, nextCursor: null },
    });
  } catch (e) { next(e); }
}

export async function cancelAppointment(req, res, next) {
  try {
    const id = Number(req.params.id);
    const alasan = req.body?.alasan ? String(req.body.alasan).trim() : null;
    const [rows] = await pool.execute(
      `SELECT a.id_appointment, a.status, p.id_user AS patient_user
       FROM appointments a
       JOIN patients p ON p.id_patient = a.id_patient
       WHERE a.id_appointment = ?`,
      [id]
    );
    const a = rows[0];
    if (!a) return res.status(404).json({ success: false, message: 'Janji temu tidak ditemukan.' });
    if (req.user.role === 'Pasien' && a.patient_user !== req.user.id_user) {
      return res.status(403).json({ success: false, message: 'Bukan janji temu milik Anda.' });
    }
    if (!['Pasien', 'Admin'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Tidak diizinkan membatalkan janji temu.' });
    }
    if (!['Menunggu', 'Dikonfirmasi'].includes(a.status)) {
      return res.status(409).json({ success: false, message: 'Status janji temu tidak dapat dibatalkan.' });
    }
    await pool.execute(
      "UPDATE appointments SET status = 'Dibatalkan', alasan_batal = ? WHERE id_appointment = ?",
      [alasan, id]
    );
    const dto = await fetchAppointmentDto(pool, id);
    res.json({ success: true, message: 'Janji temu berhasil dibatalkan.', data: dto });
  } catch (e) { next(e); }
}

const VALID_TRANSITIONS = {
  Menunggu: ['Dikonfirmasi', 'Dibatalkan'],
  Dikonfirmasi: ['Selesai', 'Dibatalkan'],
  Selesai: [],
  Dibatalkan: [],
};

export async function updateAppointmentStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;
    const [rows] = await pool.execute(
      `SELECT a.id_appointment, a.status, d.id_user AS doctor_user
       FROM appointments a
       JOIN doctors d ON d.id_doctor = a.id_doctor
       WHERE a.id_appointment = ?`,
      [id]
    );
    const a = rows[0];
    if (!a) return res.status(404).json({ success: false, message: 'Janji temu tidak ditemukan.' });
    if (req.user.role === 'Dokter' && a.doctor_user !== req.user.id_user) {
      return res.status(403).json({ success: false, message: 'Janji temu ini bukan milik Anda.' });
    }
    if (!VALID_TRANSITIONS[a.status]?.includes(status)) {
      return res.status(409).json({
        success: false,
        message: `Perubahan status dari ${a.status} ke ${status} tidak diizinkan.`,
      });
    }
    await pool.execute('UPDATE appointments SET status = ? WHERE id_appointment = ?', [status, id]);
    const dto = await fetchAppointmentDto(pool, id);
    res.json({ success: true, message: 'Status janji temu diperbarui.', data: dto });
  } catch (e) { next(e); }
}
