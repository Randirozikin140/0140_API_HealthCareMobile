import { sequelize, User, Patient } from '../models/index.js';
import { findFullUserById, mapUserDto } from './auth.controller.js';

export async function getMe(req, res, next) {
  try {
    const user = await findFullUserById(req.user.id_user);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }
    res.json({
      success: true,
      message: 'Profil berhasil dimuat.',
      data: mapUserDto(user),
    });
  } catch (e) {
    next(e);
  }
}

export async function updateMe(req, res, next) {
  const { nama, nomorTelepon, tanggalLahir, alamat, golonganDarah } = req.body;

  try {
    const updatedUser = await sequelize.transaction(async (t) => {
      const userUpdates = {};
      if (nama !== undefined) userUpdates.nama = nama.trim();
      if (nomorTelepon !== undefined) userUpdates.nomor_telepon = nomorTelepon ? nomorTelepon.trim() : null;
      if (Object.keys(userUpdates).length > 0) {
        await User.update(userUpdates, { where: { id_user: req.user.id_user }, transaction: t });
      }

      if (
        req.user.role === 'Pasien' &&
        (tanggalLahir !== undefined || alamat !== undefined || golonganDarah !== undefined)
      ) {
        const patientUpdates = {};
        if (tanggalLahir !== undefined) patientUpdates.tanggal_lahir = tanggalLahir || null;
        if (alamat !== undefined) patientUpdates.alamat = alamat ? alamat.trim() : null;
        if (golonganDarah !== undefined) patientUpdates.golongan_darah = golonganDarah || null;
        await Patient.update(patientUpdates, { where: { id_user: req.user.id_user }, transaction: t });
      }

      return findFullUserById(req.user.id_user, t);
    });

    res.json({
      success: true,
      message: 'Profil berhasil diperbarui.',
      data: mapUserDto(updatedUser),
    });
  } catch (e) {
    next(e);
  }
}
