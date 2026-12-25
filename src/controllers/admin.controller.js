import pool from '../config/db.js';

export async function getSummary(req, res, next) {
  try {
    const [[{ pasien }]] = await pool.execute('SELECT COUNT(*) AS pasien FROM patients');
    const [[{ dokter }]] = await pool.execute('SELECT COUNT(*) AS dokter FROM doctors WHERE status_aktif = 1');
    const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    const [statusRows] = await pool.execute(
      `SELECT status, COUNT(*) AS jumlah FROM appointments WHERE tanggal = ? GROUP BY status`,
      [today]
    );
    const janjiPerStatus = { Menunggu: 0, Dikonfirmasi: 0, Selesai: 0, Dibatalkan: 0 };
    for (const r of statusRows) janjiPerStatus[r.status] = Number(r.jumlah);

    res.json({
      success: true,
      message: 'Ringkasan klinik dimuat.',
      data: { pasien: Number(pasien), dokter: Number(dokter), tanggal: today, janjiPerStatus },
    });
  } catch (e) { next(e); }
}

export async function listAllPolyclinics(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT id_polyclinic AS idPolyclinic, nama, deskripsi, status_aktif AS statusAktif
       FROM polyclinics ORDER BY nama ASC`
    );
    res.json({ success: true, message: 'Data poliklinik dimuat.', data: rows });
  } catch (e) { next(e); }
}

export async function createPolyclinic(req, res, next) {
  try {
    const { nama, deskripsi } = req.body;
    const [r] = await pool.execute(
      'INSERT INTO polyclinics (nama, deskripsi, status_aktif) VALUES (?, ?, 1)',
      [nama.trim(), deskripsi ? deskripsi.trim() : null]
    );
    res.status(201).json({
      success: true,
      message: 'Poliklinik berhasil ditambahkan.',
      data: { idPolyclinic: r.insertId, nama: nama.trim(), deskripsi: deskripsi || null, statusAktif: 1 },
    });
  } catch (e) { next(e); }
}

export async function updatePolyclinic(req, res, next) {
  try {
    const { nama, deskripsi, statusAktif } = req.body;
    const [r] = await pool.execute(
      `UPDATE polyclinics
       SET nama = COALESCE(?, nama),
           deskripsi = COALESCE(?, deskripsi),
           status_aktif = COALESCE(?, status_aktif)
       WHERE id_polyclinic = ?`,
      [nama !== undefined ? nama.trim() : null, deskripsi !== undefined ? deskripsi.trim() : null, statusAktif !== undefined ? (statusAktif ? 1 : 0) : null, Number(req.params.id)]
    );
    if (!r.affectedRows) return res.status(404).json({ success: false, message: 'Poliklinik tidak ditemukan.' });
    res.json({ success: true, message: 'Poliklinik berhasil diperbarui.', data: null });
  } catch (e) { next(e); }
}

export async function listAllDoctors(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT d.id_doctor AS idDoctor, u.nama, u.email, d.nomor_lisensi AS nomorLisensi,
              d.status_aktif AS statusAktif, d.pengalaman_tahun AS pengalamanTahun,
              p.nama AS namaPoliklinik, s.nama AS namaSpesialisasi
       FROM doctors d
       JOIN users u ON u.id_user = d.id_user
       JOIN polyclinics p ON p.id_polyclinic = d.id_polyclinic
       JOIN specializations s ON s.id_specialization = d.id_specialization
       ORDER BY u.nama ASC`
    );
    res.json({ success: true, message: 'Data dokter dimuat.', data: rows });
  } catch (e) { next(e); }
}

export async function updateDoctorStatus(req, res, next) {
  try {
    const { statusAktif } = req.body;
    const [r] = await pool.execute('UPDATE doctors SET status_aktif = ? WHERE id_doctor = ?', [statusAktif ? 1 : 0, Number(req.params.id)]);
    if (!r.affectedRows) return res.status(404).json({ success: false, message: 'Dokter tidak ditemukan.' });
    res.json({ success: true, message: 'Status dokter diperbarui.', data: null });
  } catch (e) { next(e); }
}

export async function listPatients(req, res, next) {
  try {
    const q = req.query.q ? `%${String(req.query.q).trim()}%` : null;
    const where = q ? 'WHERE u.nama LIKE ? OR u.email LIKE ?' : '';
    const params = q ? [q, q] : [];
    const [rows] = await pool.execute(
      `SELECT p.id_patient AS idPatient, u.nama, u.email, u.nomor_telepon AS nomorTelepon,
              u.status_akun AS statusAkun, p.tanggal_lahir AS tanggalLahir, p.golongan_darah AS golonganDarah
       FROM patients p
       JOIN users u ON u.id_user = p.id_user
       ${where}
       ORDER BY u.nama ASC LIMIT 100`,
      params
    );
    res.json({ success: true, message: 'Data pasien dimuat.', data: rows });
  } catch (e) { next(e); }
}
