import { Op } from 'sequelize';
import {
  Polyclinic,
  Specialization,
  Doctor,
  DoctorSchedule,
  Appointment,
  User,
} from '../models/index.js';

const dayOfWeek = (date) => {
  const d = new Date(`${date}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
};

const toMinutes = (hhmmss) => {
  const [h, m] = String(hhmmss).split(':').map(Number);
  return h * 60 + m;
};

const fromMinutes = (mins) => {
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return `${h}:${m}`;
};

export async function listPolyclinics(req, res, next) {
  try {
    const where = { status_aktif: true };
    if (req.query.q && String(req.query.q).trim()) {
      const q = `%${String(req.query.q).trim()}%`;
      where[Op.or] = [{ nama: { [Op.iLike]: q } }, { deskripsi: { [Op.iLike]: q } }];
    }

    const rows = await Polyclinic.findAll({
      where,
      order: [['nama', 'ASC']],
    });
    res.json({
      success: true,
      message: 'Daftar poliklinik dimuat.',
      data: rows.map((p) => ({
        idPolyclinic: Number(p.id_polyclinic),
        nama: p.nama,
        deskripsi: p.deskripsi,
      })),
    });
  } catch (e) {
    next(e);
  }
}

export async function listSpecializations(req, res, next) {
  try {
    const where = { status_aktif: true };
    if (req.query.q && String(req.query.q).trim()) {
      const q = `%${String(req.query.q).trim()}%`;
      where[Op.or] = [{ nama: { [Op.iLike]: q } }, { deskripsi: { [Op.iLike]: q } }];
    }

    const rows = await Specialization.findAll({
      where,
      order: [['nama', 'ASC']],
    });
    res.json({
      success: true,
      message: 'Daftar spesialisasi dimuat.',
      data: rows.map((s) => ({
        idSpecialization: Number(s.id_specialization),
        nama: s.nama,
        deskripsi: s.deskripsi,
      })),
    });
  } catch (e) {
    next(e);
  }
}

export async function listDoctors(req, res, next) {
  try {
    const { idPolyclinic, idSpecialization, q } = req.query;
    const doctorWhere = { status_aktif: true };
    if (idPolyclinic) doctorWhere.id_polyclinic = Number(idPolyclinic);
    if (idSpecialization) doctorWhere.id_specialization = Number(idSpecialization);

    if (q && String(q).trim()) {
      const like = `%${String(q).trim()}%`;
      doctorWhere[Op.or] = [
        { '$user.nama$': { [Op.iLike]: like } },
        { '$polyclinic.nama$': { [Op.iLike]: like } },
        { '$specialization.nama$': { [Op.iLike]: like } },
      ];
    }

    const rows = await Doctor.findAll({
      where: doctorWhere,
      include: [
        { model: User, as: 'user', attributes: ['id_user', 'nama', 'status_akun'], where: { status_akun: 'Aktif' } },
        { model: Polyclinic, as: 'polyclinic', attributes: ['id_polyclinic', 'nama', 'status_aktif'], where: { status_aktif: true } },
        { model: Specialization, as: 'specialization', attributes: ['id_specialization', 'nama'] },
      ],
      order: [[{ model: User, as: 'user' }, 'nama', 'ASC']],
    });

    const data = rows.map((r) => ({
      idDoctor: Number(r.id_doctor),
      nama: r.user.nama,
      nomorLisensi: r.nomor_lisensi,
      bio: r.bio,
      pengalamanTahun: Number(r.pengalaman_tahun),
      poliklinik: { idPolyclinic: Number(r.polyclinic.id_polyclinic), nama: r.polyclinic.nama },
      spesialisasi: { idSpecialization: Number(r.specialization.id_specialization), nama: r.specialization.nama },
    }));

    res.json({ success: true, message: 'Daftar dokter dimuat.', data });
  } catch (e) {
    next(e);
  }
}

export async function getDoctorDetail(req, res, next) {
  try {
    const idDoctor = Number(req.params.id);
    const r = await Doctor.findOne({
      where: { id_doctor: idDoctor, status_aktif: true },
      include: [
        { model: User, as: 'user', attributes: ['nama', 'status_akun'], where: { status_akun: 'Aktif' } },
        { model: Polyclinic, as: 'polyclinic', attributes: ['id_polyclinic', 'nama'] },
        { model: Specialization, as: 'specialization', attributes: ['id_specialization', 'nama'] },
        { model: DoctorSchedule, as: 'schedules', where: { status_aktif: true }, required: false },
      ],
    });
    if (!r) return res.status(404).json({ success: false, message: 'Dokter tidak ditemukan.' });
    res.json({
      success: true,
      message: 'Detail dokter dimuat.',
      data: {
        idDoctor: Number(r.id_doctor),
        nama: r.user.nama,
        nomorLisensi: r.nomor_lisensi,
        bio: r.bio,
        pengalamanTahun: Number(r.pengalaman_tahun),
        poliklinik: { idPolyclinic: Number(r.polyclinic.id_polyclinic), nama: r.polyclinic.nama },
        spesialisasi: { idSpecialization: Number(r.specialization.id_specialization), nama: r.specialization.nama },
        jadwal: (r.schedules || []).map((s) => ({
          idSchedule: Number(s.id_schedule),
          hari: Number(s.hari),
          jamMulai: String(s.jam_mulai).slice(0, 5),
          jamSelesai: String(s.jam_selesai).slice(0, 5),
          durasiSlotMenit: Number(s.durasi_slot_menit),
        })),
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function getDoctorAvailability(req, res, next) {
  try {
    const idDoctor = Number(req.params.id);
    const { tanggal } = req.query;
    const hari = dayOfWeek(tanggal);

    const schedules = await DoctorSchedule.findAll({
      where: { id_doctor: idDoctor, hari, status_aktif: true },
      include: [{ model: Doctor, as: 'doctor', where: { status_aktif: true }, attributes: ['id_doctor'] }],
      order: [['jam_mulai', 'ASC']],
    });

    const booked = await Appointment.findAll({
      where: {
        id_doctor: idDoctor,
        tanggal,
        status: { [Op.ne]: 'Dibatalkan' },
      },
      attributes: ['jam_mulai'],
    });
    const bookedSet = new Set(booked.map((b) => String(b.jam_mulai).slice(0, 5)));

    const now = new Date();
    const wibNow = new Date(now.getTime() + 7 * 3600000);
    const todayIso = wibNow.toISOString().slice(0, 10);
    const nowMinutes = wibNow.getUTCHours() * 60 + wibNow.getUTCMinutes();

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
  } catch (e) {
    next(e);
  }
}
