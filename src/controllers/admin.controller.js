import bcrypt from 'bcrypt';
import { Op } from 'sequelize';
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
} from '../models/index.js';

const BCRYPT_ROUNDS = Number(process.env.BCRYPT_ROUNDS || 10);

export async function getSummary(req, res, next) {
  try {
    const [pasien, dokter] = await Promise.all([
      Patient.count(),
      Doctor.count({ where: { status_aktif: true } }),
    ]);

    const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    const todayRows = await Appointment.findAll({
      where: { tanggal: today },
      attributes: ['status', [sequelize.fn('COUNT', sequelize.col('id_appointment')), 'jumlah']],
      group: ['status'],
      raw: true,
    });

    const janjiPerStatus = { Menunggu: 0, Dikonfirmasi: 0, Selesai: 0, Dibatalkan: 0 };
    for (const r of todayRows) janjiPerStatus[r.status] = Number(r.jumlah);

    res.json({
      success: true,
      message: 'Ringkasan klinik dimuat.',
      data: { pasien, dokter, tanggal: today, janjiPerStatus },
    });
  } catch (e) {
    next(e);
  }
}

// ======================= POLIKLINIK (CRUDS) =======================
export async function listAllPolyclinics(req, res, next) {
  try {
    const where = {};
    if (req.query.q && String(req.query.q).trim()) {
      const like = `%${String(req.query.q).trim()}%`;
      where[Op.or] = [{ nama: { [Op.iLike]: like } }, { deskripsi: { [Op.iLike]: like } }];
    }
    const rows = await Polyclinic.findAll({ where, order: [['nama', 'ASC']] });
    res.json({
      success: true,
      message: 'Data poliklinik dimuat.',
      data: rows.map((p) => ({
        idPolyclinic: Number(p.id_polyclinic),
        nama: p.nama,
        deskripsi: p.deskripsi,
        statusAktif: p.status_aktif ? 1 : 0,
      })),
    });
  } catch (e) {
    next(e);
  }
}

export async function getPolyclinicDetail(req, res, next) {
  try {
    const p = await Polyclinic.findByPk(Number(req.params.id));
    if (!p) return res.status(404).json({ success: false, message: 'Poliklinik tidak ditemukan.' });
    res.json({
      success: true,
      message: 'Detail poliklinik dimuat.',
      data: {
        idPolyclinic: Number(p.id_polyclinic),
        nama: p.nama,
        deskripsi: p.deskripsi,
        statusAktif: p.status_aktif ? 1 : 0,
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function createPolyclinic(req, res, next) {
  try {
    const { nama, deskripsi } = req.body;
    const p = await Polyclinic.create({
      nama: nama.trim(),
      deskripsi: deskripsi ? deskripsi.trim() : null,
      status_aktif: true,
    });
    res.status(201).json({
      success: true,
      message: 'Poliklinik berhasil ditambahkan.',
      data: {
        idPolyclinic: Number(p.id_polyclinic),
        nama: p.nama,
        deskripsi: p.deskripsi,
        statusAktif: 1,
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function updatePolyclinic(req, res, next) {
  try {
    const p = await Polyclinic.findByPk(Number(req.params.id));
    if (!p) return res.status(404).json({ success: false, message: 'Poliklinik tidak ditemukan.' });

    const { nama, deskripsi, statusAktif } = req.body;
    await p.update({
      nama: nama !== undefined ? nama.trim() : p.nama,
      deskripsi: deskripsi !== undefined ? (deskripsi ? deskripsi.trim() : null) : p.deskripsi,
      status_aktif: statusAktif !== undefined ? Boolean(statusAktif) : p.status_aktif,
    });
    res.json({
      success: true,
      message: 'Poliklinik berhasil diperbarui.',
      data: {
        idPolyclinic: Number(p.id_polyclinic),
        nama: p.nama,
        deskripsi: p.deskripsi,
        statusAktif: p.status_aktif ? 1 : 0,
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function deletePolyclinic(req, res, next) {
  try {
    const p = await Polyclinic.findByPk(Number(req.params.id));
    if (!p) return res.status(404).json({ success: false, message: 'Poliklinik tidak ditemukan.' });
    await p.update({ status_aktif: false });
    res.json({ success: true, message: 'Poliklinik dinonaktifkan (soft delete).', data: { idPolyclinic: Number(p.id_polyclinic), statusAktif: 0 } });
  } catch (e) {
    next(e);
  }
}

// ======================= SPESIALISASI (CRUDS) =======================
export async function listAllSpecializations(req, res, next) {
  try {
    const where = {};
    if (req.query.q && String(req.query.q).trim()) {
      const like = `%${String(req.query.q).trim()}%`;
      where[Op.or] = [{ nama: { [Op.iLike]: like } }, { deskripsi: { [Op.iLike]: like } }];
    }
    const rows = await Specialization.findAll({ where, order: [['nama', 'ASC']] });
    res.json({
      success: true,
      message: 'Data spesialisasi dimuat.',
      data: rows.map((s) => ({
        idSpecialization: Number(s.id_specialization),
        nama: s.nama,
        deskripsi: s.deskripsi,
        statusAktif: s.status_aktif ? 1 : 0,
      })),
    });
  } catch (e) {
    next(e);
  }
}

export async function getSpecializationDetail(req, res, next) {
  try {
    const s = await Specialization.findByPk(Number(req.params.id));
    if (!s) return res.status(404).json({ success: false, message: 'Spesialisasi tidak ditemukan.' });
    res.json({
      success: true,
      message: 'Detail spesialisasi dimuat.',
      data: {
        idSpecialization: Number(s.id_specialization),
        nama: s.nama,
        deskripsi: s.deskripsi,
        statusAktif: s.status_aktif ? 1 : 0,
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function createSpecialization(req, res, next) {
  try {
    const { nama, deskripsi } = req.body;
    const s = await Specialization.create({
      nama: nama.trim(),
      deskripsi: deskripsi ? deskripsi.trim() : null,
      status_aktif: true,
    });
    res.status(201).json({
      success: true,
      message: 'Spesialisasi berhasil ditambahkan.',
      data: {
        idSpecialization: Number(s.id_specialization),
        nama: s.nama,
        deskripsi: s.deskripsi,
        statusAktif: 1,
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function updateSpecialization(req, res, next) {
  try {
    const s = await Specialization.findByPk(Number(req.params.id));
    if (!s) return res.status(404).json({ success: false, message: 'Spesialisasi tidak ditemukan.' });

    const { nama, deskripsi, statusAktif } = req.body;
    await s.update({
      nama: nama !== undefined ? nama.trim() : s.nama,
      deskripsi: deskripsi !== undefined ? (deskripsi ? deskripsi.trim() : null) : s.deskripsi,
      status_aktif: statusAktif !== undefined ? Boolean(statusAktif) : s.status_aktif,
    });
    res.json({
      success: true,
      message: 'Spesialisasi berhasil diperbarui.',
      data: {
        idSpecialization: Number(s.id_specialization),
        nama: s.nama,
        deskripsi: s.deskripsi,
        statusAktif: s.status_aktif ? 1 : 0,
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function deleteSpecialization(req, res, next) {
  try {
    const s = await Specialization.findByPk(Number(req.params.id));
    if (!s) return res.status(404).json({ success: false, message: 'Spesialisasi tidak ditemukan.' });
    await s.update({ status_aktif: false });
    res.json({ success: true, message: 'Spesialisasi dinonaktifkan (soft delete).', data: { idSpecialization: Number(s.id_specialization), statusAktif: 0 } });
  } catch (e) {
    next(e);
  }
}

// ======================= DOKTER (CRUDS) =======================
function mapAdminDoctor(d) {
  return {
    idDoctor: Number(d.id_doctor),
    idUser: Number(d.user.id_user),
    nama: d.user.nama,
    email: d.user.email,
    nomorTelepon: d.user.nomor_telepon || null,
    nomorLisensi: d.nomor_lisensi,
    bio: d.bio || null,
    statusAktif: d.status_aktif ? 1 : 0,
    pengalamanTahun: Number(d.pengalaman_tahun),
    idPolyclinic: Number(d.polyclinic.id_polyclinic),
    namaPoliklinik: d.polyclinic.nama,
    idSpecialization: Number(d.specialization.id_specialization),
    namaSpesialisasi: d.specialization.nama,
  };
}

export async function listAllDoctors(req, res, next) {
  try {
    const where = {};
    if (req.query.q && String(req.query.q).trim()) {
      const like = `%${String(req.query.q).trim()}%`;
      where[Op.or] = [
        { '$user.nama$': { [Op.iLike]: like } },
        { '$user.email$': { [Op.iLike]: like } },
        { nomor_lisensi: { [Op.iLike]: like } },
        { '$polyclinic.nama$': { [Op.iLike]: like } },
        { '$specialization.nama$': { [Op.iLike]: like } },
      ];
    }
    const rows = await Doctor.findAll({
      where,
      include: [
        { model: User, as: 'user', attributes: ['id_user', 'nama', 'email', 'nomor_telepon'] },
        { model: Polyclinic, as: 'polyclinic', attributes: ['id_polyclinic', 'nama'] },
        { model: Specialization, as: 'specialization', attributes: ['id_specialization', 'nama'] },
      ],
      order: [[{ model: User, as: 'user' }, 'nama', 'ASC']],
    });
    res.json({ success: true, message: 'Data dokter dimuat.', data: rows.map(mapAdminDoctor) });
  } catch (e) {
    next(e);
  }
}

export async function getAdminDoctorDetail(req, res, next) {
  try {
    const d = await Doctor.findByPk(Number(req.params.id), {
      include: [
        { model: User, as: 'user', attributes: ['id_user', 'nama', 'email', 'nomor_telepon'] },
        { model: Polyclinic, as: 'polyclinic', attributes: ['id_polyclinic', 'nama'] },
        { model: Specialization, as: 'specialization', attributes: ['id_specialization', 'nama'] },
      ],
    });
    if (!d) return res.status(404).json({ success: false, message: 'Dokter tidak ditemukan.' });
    res.json({ success: true, message: 'Detail dokter dimuat.', data: mapAdminDoctor(d) });
  } catch (e) {
    next(e);
  }
}

export async function createDoctor(req, res, next) {
  const { nama, email, password, nomorTelepon, idPolyclinic, idSpecialization, nomorLisensi, bio, pengalamanTahun } = req.body;
  try {
    const dokterRole = await Role.findOne({ where: { nama_role: 'Dokter' } });
    if (!dokterRole) return res.status(500).json({ success: false, message: 'Role Dokter belum tersedia.' });

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const created = await sequelize.transaction(async (t) => {
      const user = await User.create(
        {
          id_role: dokterRole.id_role,
          nama: nama.trim(),
          email: email.trim().toLowerCase(),
          password_hash: passwordHash,
          nomor_telepon: nomorTelepon ? nomorTelepon.trim() : null,
          status_akun: 'Aktif',
        },
        { transaction: t }
      );
      const doc = await Doctor.create(
        {
          id_user: user.id_user,
          id_polyclinic: Number(idPolyclinic),
          id_specialization: Number(idSpecialization),
          nomor_lisensi: nomorLisensi.trim(),
          bio: bio ? bio.trim() : null,
          pengalaman_tahun: pengalamanTahun !== undefined ? Number(pengalamanTahun) : 5,
          status_aktif: true,
        },
        { transaction: t }
      );
      return Doctor.findByPk(doc.id_doctor, {
        include: [
          { model: User, as: 'user', attributes: ['id_user', 'nama', 'email', 'nomor_telepon'] },
          { model: Polyclinic, as: 'polyclinic', attributes: ['id_polyclinic', 'nama'] },
          { model: Specialization, as: 'specialization', attributes: ['id_specialization', 'nama'] },
        ],
        transaction: t,
      });
    });
    res.status(201).json({ success: true, message: 'Dokter berhasil ditambahkan.', data: mapAdminDoctor(created) });
  } catch (e) {
    next(e);
  }
}

export async function updateDoctor(req, res, next) {
  const id = Number(req.params.id);
  const { nama, nomorTelepon, idPolyclinic, idSpecialization, nomorLisensi, bio, pengalamanTahun, statusAktif } = req.body;
  try {
    const updated = await sequelize.transaction(async (t) => {
      const doc = await Doctor.findByPk(id, { transaction: t });
      if (!doc) return null;

      if (nama !== undefined || nomorTelepon !== undefined) {
        const userUpdates = {};
        if (nama !== undefined) userUpdates.nama = nama.trim();
        if (nomorTelepon !== undefined) userUpdates.nomor_telepon = nomorTelepon ? nomorTelepon.trim() : null;
        await User.update(userUpdates, { where: { id_user: doc.id_user }, transaction: t });
      }

      const docUpdates = {};
      if (idPolyclinic !== undefined) docUpdates.id_polyclinic = Number(idPolyclinic);
      if (idSpecialization !== undefined) docUpdates.id_specialization = Number(idSpecialization);
      if (nomorLisensi !== undefined) docUpdates.nomor_lisensi = nomorLisensi.trim();
      if (bio !== undefined) docUpdates.bio = bio ? bio.trim() : null;
      if (pengalamanTahun !== undefined) docUpdates.pengalaman_tahun = Number(pengalamanTahun);
      if (statusAktif !== undefined) docUpdates.status_aktif = Boolean(statusAktif);
      await doc.update(docUpdates, { transaction: t });

      return Doctor.findByPk(id, {
        include: [
          { model: User, as: 'user', attributes: ['id_user', 'nama', 'email', 'nomor_telepon'] },
          { model: Polyclinic, as: 'polyclinic', attributes: ['id_polyclinic', 'nama'] },
          { model: Specialization, as: 'specialization', attributes: ['id_specialization', 'nama'] },
        ],
        transaction: t,
      });
    });
    if (!updated) return res.status(404).json({ success: false, message: 'Dokter tidak ditemukan.' });
    res.json({ success: true, message: 'Data dokter diperbarui.', data: mapAdminDoctor(updated) });
  } catch (e) {
    next(e);
  }
}

export async function deleteDoctor(req, res, next) {
  try {
    const doc = await Doctor.findByPk(Number(req.params.id));
    if (!doc) return res.status(404).json({ success: false, message: 'Dokter tidak ditemukan.' });
    await doc.update({ status_aktif: false });
    res.json({ success: true, message: 'Dokter dinonaktifkan (soft delete).', data: { idDoctor: Number(doc.id_doctor), statusAktif: 0 } });
  } catch (e) {
    next(e);
  }
}

// ======================= JADWAL DOKTER (CRUDS) =======================
function mapSchedule(s) {
  return {
    idSchedule: Number(s.id_schedule),
    idDoctor: Number(s.id_doctor),
    namaDokter: s.doctor?.user?.nama || null,
    hari: Number(s.hari),
    jamMulai: String(s.jam_mulai).slice(0, 5),
    jamSelesai: String(s.jam_selesai).slice(0, 5),
    durasiSlotMenit: Number(s.durasi_slot_menit),
    statusAktif: s.status_aktif ? 1 : 0,
  };
}

export async function listSchedules(req, res, next) {
  try {
    const where = {};
    if (req.query.idDoctor) where.id_doctor = Number(req.query.idDoctor);
    if (req.query.hari) where.hari = Number(req.query.hari);
    if (req.query.q && String(req.query.q).trim()) {
      where['$doctor.user.nama$'] = { [Op.iLike]: `%${String(req.query.q).trim()}%` };
    }
    const rows = await DoctorSchedule.findAll({
      where,
      include: [{ model: Doctor, as: 'doctor', include: [{ model: User, as: 'user', attributes: ['nama'] }] }],
      order: [
        ['id_doctor', 'ASC'],
        ['hari', 'ASC'],
        ['jam_mulai', 'ASC'],
      ],
    });
    res.json({ success: true, message: 'Data jadwal dokter dimuat.', data: rows.map(mapSchedule) });
  } catch (e) {
    next(e);
  }
}

export async function createSchedule(req, res, next) {
  try {
    const { idDoctor, hari, jamMulai, jamSelesai, durasiSlotMenit } = req.body;
    const s = await DoctorSchedule.create({
      id_doctor: Number(idDoctor),
      hari: Number(hari),
      jam_mulai: jamMulai.length === 5 ? `${jamMulai}:00` : jamMulai,
      jam_selesai: jamSelesai.length === 5 ? `${jamSelesai}:00` : jamSelesai,
      durasi_slot_menit: Number(durasiSlotMenit),
      status_aktif: true,
    });
    const full = await DoctorSchedule.findByPk(s.id_schedule, {
      include: [{ model: Doctor, as: 'doctor', include: [{ model: User, as: 'user', attributes: ['nama'] }] }],
    });
    res.status(201).json({ success: true, message: 'Jadwal dokter berhasil ditambahkan.', data: mapSchedule(full) });
  } catch (e) {
    next(e);
  }
}

export async function updateSchedule(req, res, next) {
  try {
    const s = await DoctorSchedule.findByPk(Number(req.params.id));
    if (!s) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan.' });
    const { hari, jamMulai, jamSelesai, durasiSlotMenit, statusAktif } = req.body;
    await s.update({
      hari: hari !== undefined ? Number(hari) : s.hari,
      jam_mulai: jamMulai !== undefined ? (jamMulai.length === 5 ? `${jamMulai}:00` : jamMulai) : s.jam_mulai,
      jam_selesai: jamSelesai !== undefined ? (jamSelesai.length === 5 ? `${jamSelesai}:00` : jamSelesai) : s.jam_selesai,
      durasi_slot_menit: durasiSlotMenit !== undefined ? Number(durasiSlotMenit) : s.durasi_slot_menit,
      status_aktif: statusAktif !== undefined ? Boolean(statusAktif) : s.status_aktif,
    });
    const full = await DoctorSchedule.findByPk(s.id_schedule, {
      include: [{ model: Doctor, as: 'doctor', include: [{ model: User, as: 'user', attributes: ['nama'] }] }],
    });
    res.json({ success: true, message: 'Jadwal dokter diperbarui.', data: mapSchedule(full) });
  } catch (e) {
    next(e);
  }
}

export async function deleteSchedule(req, res, next) {
  try {
    const s = await DoctorSchedule.findByPk(Number(req.params.id));
    if (!s) return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan.' });
    await s.update({ status_aktif: false });
    res.json({ success: true, message: 'Jadwal dokter dinonaktifkan (soft delete).', data: { idSchedule: Number(s.id_schedule), statusAktif: 0 } });
  } catch (e) {
    next(e);
  }
}

// ======================= PASIEN (CRUDS) =======================
function mapPatient(p) {
  return {
    idPatient: Number(p.id_patient),
    idUser: Number(p.user.id_user),
    nama: p.user.nama,
    email: p.user.email,
    nomorTelepon: p.user.nomor_telepon || null,
    statusAkun: p.user.status_akun,
    tanggalLahir: p.tanggal_lahir || null,
    alamat: p.alamat || null,
    golonganDarah: p.golongan_darah || null,
  };
}

export async function listPatients(req, res, next) {
  try {
    const where = {};
    if (req.query.q && String(req.query.q).trim()) {
      const like = `%${String(req.query.q).trim()}%`;
      where[Op.or] = [
        { '$user.nama$': { [Op.iLike]: like } },
        { '$user.email$': { [Op.iLike]: like } },
        { '$user.nomor_telepon$': { [Op.iLike]: like } },
      ];
    }
    const rows = await Patient.findAll({
      where,
      include: [{ model: User, as: 'user', attributes: ['id_user', 'nama', 'email', 'nomor_telepon', 'status_akun'] }],
      order: [[{ model: User, as: 'user' }, 'nama', 'ASC']],
      limit: 100,
      subQuery: false,
    });
    res.json({ success: true, message: 'Data pasien dimuat.', data: rows.map(mapPatient) });
  } catch (e) {
    next(e);
  }
}

export async function getPatientDetail(req, res, next) {
  try {
    const p = await Patient.findByPk(Number(req.params.id), {
      include: [{ model: User, as: 'user', attributes: ['id_user', 'nama', 'email', 'nomor_telepon', 'status_akun'] }],
    });
    if (!p) return res.status(404).json({ success: false, message: 'Pasien tidak ditemukan.' });
    res.json({ success: true, message: 'Detail pasien dimuat.', data: mapPatient(p) });
  } catch (e) {
    next(e);
  }
}

export async function createPatient(req, res, next) {
  const { nama, email, password, nomorTelepon, tanggalLahir, alamat, golonganDarah } = req.body;
  try {
    const pasienRole = await Role.findOne({ where: { nama_role: 'Pasien' } });
    if (!pasienRole) return res.status(500).json({ success: false, message: 'Role Pasien belum tersedia.' });

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const created = await sequelize.transaction(async (t) => {
      const user = await User.create(
        {
          id_role: pasienRole.id_role,
          nama: nama.trim(),
          email: email.trim().toLowerCase(),
          password_hash: passwordHash,
          nomor_telepon: nomorTelepon ? nomorTelepon.trim() : null,
          status_akun: 'Aktif',
        },
        { transaction: t }
      );
      const pat = await Patient.create(
        {
          id_user: user.id_user,
          tanggal_lahir: tanggalLahir || null,
          alamat: alamat ? alamat.trim() : null,
          golongan_darah: golonganDarah || null,
        },
        { transaction: t }
      );
      return Patient.findByPk(pat.id_patient, {
        include: [{ model: User, as: 'user', attributes: ['id_user', 'nama', 'email', 'nomor_telepon', 'status_akun'] }],
        transaction: t,
      });
    });
    res.status(201).json({ success: true, message: 'Pasien berhasil ditambahkan.', data: mapPatient(created) });
  } catch (e) {
    next(e);
  }
}

export async function updatePatient(req, res, next) {
  const id = Number(req.params.id);
  const { nama, nomorTelepon, statusAkun, tanggalLahir, alamat, golonganDarah } = req.body;
  try {
    const updated = await sequelize.transaction(async (t) => {
      const pat = await Patient.findByPk(id, { transaction: t });
      if (!pat) return null;

      if (nama !== undefined || nomorTelepon !== undefined || statusAkun !== undefined) {
        const userUpdates = {};
        if (nama !== undefined) userUpdates.nama = nama.trim();
        if (nomorTelepon !== undefined) userUpdates.nomor_telepon = nomorTelepon ? nomorTelepon.trim() : null;
        if (statusAkun !== undefined) userUpdates.status_akun = statusAkun;
        await User.update(userUpdates, { where: { id_user: pat.id_user }, transaction: t });
      }

      const patUpdates = {};
      if (tanggalLahir !== undefined) patUpdates.tanggal_lahir = tanggalLahir || null;
      if (alamat !== undefined) patUpdates.alamat = alamat ? alamat.trim() : null;
      if (golonganDarah !== undefined) patUpdates.golongan_darah = golonganDarah || null;
      await pat.update(patUpdates, { transaction: t });

      return Patient.findByPk(id, {
        include: [{ model: User, as: 'user', attributes: ['id_user', 'nama', 'email', 'nomor_telepon', 'status_akun'] }],
        transaction: t,
      });
    });
    if (!updated) return res.status(404).json({ success: false, message: 'Pasien tidak ditemukan.' });
    res.json({ success: true, message: 'Data pasien diperbarui.', data: mapPatient(updated) });
  } catch (e) {
    next(e);
  }
}

export async function deletePatient(req, res, next) {
  try {
    const pat = await Patient.findByPk(Number(req.params.id));
    if (!pat) return res.status(404).json({ success: false, message: 'Pasien tidak ditemukan.' });
    await User.update({ status_akun: 'Nonaktif' }, { where: { id_user: pat.id_user } });
    res.json({ success: true, message: 'Akun pasien dinonaktifkan (soft delete).', data: { idPatient: Number(pat.id_patient), statusAkun: 'Nonaktif' } });
  } catch (e) {
    next(e);
  }
}
