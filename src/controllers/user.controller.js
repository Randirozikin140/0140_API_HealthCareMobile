import pool from '../config/db.js';

export async function getMe(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT u.id_user, u.nama, u.email, u.nomor_telepon, u.status_akun, r.nama_role,
              p.id_patient, p.tanggal_lahir, p.alamat, p.golongan_darah,
              d.id_doctor
       FROM users u
       JOIN roles r ON r.id_role = u.id_role
       LEFT JOIN patients p ON p.id_user = u.id_user
       LEFT JOIN doctors d ON d.id_user = u.id_user
       WHERE u.id_user = ? LIMIT 1`,
      [req.user.id_user]
    );
    const u = rows[0];
    if (!u) return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    res.json({
      success: true,
      message: 'Profil berhasil dimuat.',
      data: {
        id: u.id_user,
        nama: u.nama,
        email: u.email,
        nomorTelepon: u.nomor_telepon,
        role: u.nama_role,
        statusAkun: u.status_akun,
        idPatient: u.id_patient,
        idDoctor: u.id_doctor,
        tanggalLahir: u.tanggal_lahir,
        alamat: u.alamat,
        golonganDarah: u.golongan_darah,
      },
    });
  } catch (e) { next(e); }
}

export async function updateMe(req, res, next) {
  const { nama, nomorTelepon, tanggalLahir, alamat, golonganDarah } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (nama !== undefined || nomorTelepon !== undefined) {
      await conn.execute(
        `UPDATE users
         SET nama = COALESCE(?, nama),
             nomor_telepon = COALESCE(?, nomor_telepon)
         WHERE id_user = ?`,
        [nama !== undefined ? nama.trim() : null, nomorTelepon !== undefined ? nomorTelepon.trim() : null, req.user.id_user]
      );
    }
    if (req.user.role === 'Pasien' && (tanggalLahir !== undefined || alamat !== undefined || golonganDarah !== undefined)) {
      await conn.execute(
        `UPDATE patients
         SET tanggal_lahir = COALESCE(?, tanggal_lahir),
             alamat = COALESCE(?, alamat),
             golongan_darah = COALESCE(?, golongan_darah)
         WHERE id_user = ?`,
        [tanggalLahir || null, alamat !== undefined ? alamat.trim() : null, golonganDarah || null, req.user.id_user]
      );
    }
    await conn.commit();
    return getMe(req, res, next);
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
}
