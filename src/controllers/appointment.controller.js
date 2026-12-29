import { Op } from 'sequelize';
import {
  sequelize,
  Appointment,
  Patient,
  Doctor,
  DoctorSchedule,
  Polyclinic,
  Specialization,
  MedicalRecord,
  User,
} from '../models/index.js';

const dayOfWeek = (date) => {
  const d = new Date(`${date}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
};

const VALID_TRANSITIONS = {
  Menunggu: ['Dikonfirmasi', 'Dibatalkan'],
  Dikonfirmasi: ['Selesai', 'Dibatalkan'],
  Selesai: [],
  Dibatalkan: [],
};

function mapAppointmentDto(a) {
  return {
    idAppointment: Number(a.id_appointment),
    status: a.status,
    tanggal: String(a.tanggal).slice(0, 10),
    jamMulai: String(a.jam_mulai).slice(0, 5),
    jamSelesai: String(a.jam_selesai).slice(0, 5),
    keluhan: a.keluhan,
    alasanBatal: a.alasan_batal || null,
    pasien: {
      idPatient: Number(a.patient.id_patient),
      nama: a.patient.user.nama,
    },
    dokter: {
      idDoctor: Number(a.doctor.id_doctor),
      nama: a.doctor.user.nama,
      namaPoliklinik: a.doctor.polyclinic.nama,
      namaSpesialisasi: a.doctor.specialization.nama,
    },
    idRekamMedis: a.medicalRecord && !a.medicalRecord.is_archived ? Number(a.medicalRecord.id_record) : null,
  };
}

const APPOINTMENT_INCLUDE = [
  {
    model: Patient,
    as: 'patient',
    include: [{ model: User, as: 'user', attributes: ['id_user', 'nama'] }],
  },
  {
    model: Doctor,
    as: 'doctor',
    include: [
      { model: User, as: 'user', attributes: ['id_user', 'nama'] },
      { model: Polyclinic, as: 'polyclinic', attributes: ['id_polyclinic', 'nama'] },
      { model: Specialization, as: 'specialization', attributes: ['id_specialization', 'nama'] },
    ],
  },
  {
    model: MedicalRecord,
    as: 'medicalRecord',
    attributes: ['id_record', 'is_archived'],
    required: false,
  },
];

async function findAppointmentDto(idAppointment, transaction) {
  const row = await Appointment.findByPk(idAppointment, {
    include: APPOINTMENT_INCLUDE,
    transaction,
  });
  return row ? mapAppointmentDto(row) : null;
}

function findMatchingSlot(schedules, jamMulai) {
  const [hs, ms] = jamMulai.split(':').map(Number);
  const requested = hs * 60 + ms;
  return schedules.find((s) => {
    const [h1, m1] = String(s.jam_mulai).split(':').map(Number);
    const [h2, m2] = String(s.jam_selesai).split(':').map(Number);
    const start = h1 * 60 + m1;
    const end = h2 * 60 + m2;
    const step = Number(s.durasi_slot_menit);
    return requested >= start && requested + step <= end && (requested - start) % step === 0;
  });
}

function computeEndTime(jamMulai, durationMinutes) {
  const [hs, ms] = jamMulai.split(':').map(Number);
  return new Date(Date.UTC(2000, 0, 1, hs, ms + Number(durationMinutes)))
    .toISOString()
    .slice(11, 19);
}

export async function createAppointment(req, res, next) {
  const idDoctor = Number(req.body.idDoctor ?? req.body.id_doctor);
  const tanggal = req.body.tanggal;
  const jamMulaiRaw = String(req.body.jamMulai ?? req.body.jam_mulai);
  const jamMulai = jamMulaiRaw.length === 5 ? `${jamMulaiRaw}:00` : jamMulaiRaw;
  const keluhan = req.body.keluhan;

  try {
    const dto = await sequelize.transaction(async (t) => {
      const patient = await Patient.findOne({
        where: { id_user: req.user.id_user },
        transaction: t,
      });
      if (!patient) {
        const err = new Error('Profil pasien tidak ditemukan.');
        err.statusCode = 403;
        throw err;
      }

      // Lock baris dokter untuk mencegah race condition booking bersamaan
      const doctor = await Doctor.findOne({
        where: { id_doctor: idDoctor, status_aktif: true },
        lock: t.LOCK.UPDATE,
        transaction: t,
      });
      if (!doctor) {
        const err = new Error('Dokter tidak ditemukan atau tidak aktif.');
        err.statusCode = 404;
        throw err;
      }

      const schedules = await DoctorSchedule.findAll({
        where: { id_doctor: idDoctor, hari: dayOfWeek(tanggal), status_aktif: true },
        transaction: t,
      });

      const slot = findMatchingSlot(schedules, jamMulai);
      if (!slot) {
        const err = new Error('Slot tidak sesuai jadwal praktik dokter.');
        err.statusCode = 400;
        throw err;
      }

      const patientClash = await Appointment.findOne({
        where: {
          id_patient: patient.id_patient,
          tanggal,
          jam_mulai: jamMulai,
          status: { [Op.ne]: 'Dibatalkan' },
        },
        transaction: t,
      });
      if (patientClash) {
        const err = new Error('Anda sudah memiliki janji temu aktif pada tanggal dan jam yang sama.');
        err.statusCode = 409;
        err.code = 'PASIEN_BENTROK';
        throw err;
      }

      const created = await Appointment.create(
        {
          id_patient: patient.id_patient,
          id_doctor: idDoctor,
          tanggal,
          jam_mulai: jamMulai,
          jam_selesai: computeEndTime(jamMulai, slot.durasi_slot_menit),
          keluhan: keluhan.trim(),
          status: 'Menunggu',
        },
        { transaction: t }
      );

      return findAppointmentDto(created.id_appointment, t);
    });

    res.status(201).json({ success: true, message: 'Janji temu berhasil dibuat.', data: dto });
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError' || e.parent?.code === '23505') {
      return res.status(409).json({
        success: false,
        code: 'SLOT_TERISI',
        message: 'Slot sudah dipesan pasien lain. Silakan pilih slot waktu lainnya.',
      });
    }
    if (e.code === 'PASIEN_BENTROK') {
      return res.status(409).json({ success: false, code: 'PASIEN_BENTROK', message: e.message });
    }
    next(e);
  }
}

export async function listAppointments(req, res, next) {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit || 50), 1), 100);
    const where = {};

    if (req.user.role === 'Pasien') {
      where['$patient.id_user$'] = req.user.id_user;
    } else if (req.user.role === 'Dokter') {
      where['$doctor.id_user$'] = req.user.id_user;
    }

    if (req.query.status) where.status = String(req.query.status);
    if (req.query.date) where.tanggal = String(req.query.date);

    if (req.query.q && String(req.query.q).trim()) {
      const like = `%${String(req.query.q).trim()}%`;
      where[Op.or] = [
        { '$doctor.user.nama$': { [Op.iLike]: like } },
        { '$patient.user.nama$': { [Op.iLike]: like } },
        { '$doctor.polyclinic.nama$': { [Op.iLike]: like } },
        { keluhan: { [Op.iLike]: like } },
      ];
    }

    const rows = await Appointment.findAll({
      where,
      include: APPOINTMENT_INCLUDE,
      order: [
        ['tanggal', 'DESC'],
        ['jam_mulai', 'DESC'],
      ],
      limit,
      subQuery: false,
    });

    res.json({
      success: true,
      message: 'Daftar janji temu dimuat.',
      data: { items: rows.map(mapAppointmentDto), limit, nextCursor: null },
    });
  } catch (e) {
    next(e);
  }
}

export async function getAppointmentDetail(req, res, next) {
  try {
    const row = await Appointment.findByPk(Number(req.params.id), { include: APPOINTMENT_INCLUDE });
    if (!row) return res.status(404).json({ success: false, message: 'Janji temu tidak ditemukan.' });

    const allowed =
      req.user.role === 'Admin' ||
      (req.user.role === 'Pasien' && Number(row.patient.id_user) === req.user.id_user) ||
      (req.user.role === 'Dokter' && Number(row.doctor.id_user) === req.user.id_user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Tidak memiliki akses ke janji temu ini.' });
    }

    res.json({ success: true, message: 'Detail janji temu dimuat.', data: mapAppointmentDto(row) });
  } catch (e) {
    next(e);
  }
}

export async function updateAppointment(req, res, next) {
  const id = Number(req.params.id);
  const { tanggal, keluhan } = req.body;
  const jamMulaiRaw = req.body.jamMulai ?? req.body.jam_mulai;

  try {
    const dto = await sequelize.transaction(async (t) => {
      const appt = await Appointment.findByPk(id, {
        include: [
          { model: Patient, as: 'patient', attributes: ['id_patient', 'id_user'] },
          { model: Doctor, as: 'doctor', attributes: ['id_doctor', 'status_aktif'] },
        ],
        lock: t.LOCK.UPDATE,
        transaction: t,
      });

      if (!appt) {
        const err = new Error('Janji temu tidak ditemukan.');
        err.statusCode = 404;
        throw err;
      }
      if (req.user.role === 'Pasien' && Number(appt.patient.id_user) !== req.user.id_user) {
        const err = new Error('Bukan janji temu milik Anda.');
        err.statusCode = 403;
        throw err;
      }
      if (!['Menunggu', 'Dikonfirmasi'].includes(appt.status)) {
        const err = new Error('Janji temu yang sudah selesai atau dibatalkan tidak dapat diubah.');
        err.statusCode = 409;
        throw err;
      }

      const nextTanggal = tanggal ?? String(appt.tanggal).slice(0, 10);
      const nextJamRaw = jamMulaiRaw ?? String(appt.jam_mulai).slice(0, 5);
      const nextJam = nextJamRaw.length === 5 ? `${nextJamRaw}:00` : nextJamRaw;
      let nextJamSelesai = appt.jam_selesai;

      if (tanggal !== undefined || jamMulaiRaw !== undefined) {
        const schedules = await DoctorSchedule.findAll({
          where: { id_doctor: appt.id_doctor, hari: dayOfWeek(nextTanggal), status_aktif: true },
          transaction: t,
        });
        const slot = findMatchingSlot(schedules, nextJam);
        if (!slot) {
          const err = new Error('Jadwal baru tidak sesuai jam praktik dokter.');
          err.statusCode = 400;
          throw err;
        }
        nextJamSelesai = computeEndTime(nextJam, slot.durasi_slot_menit);
      }

      await appt.update(
        {
          tanggal: nextTanggal,
          jam_mulai: nextJam,
          jam_selesai: nextJamSelesai,
          keluhan: keluhan !== undefined ? keluhan.trim() : appt.keluhan,
        },
        { transaction: t }
      );

      return findAppointmentDto(id, t);
    });

    res.json({ success: true, message: 'Janji temu berhasil diperbarui.', data: dto });
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError' || e.parent?.code === '23505') {
      return res.status(409).json({
        success: false,
        code: 'SLOT_TERISI',
        message: 'Slot baru sudah dipesan pasien lain.',
      });
    }
    next(e);
  }
}

export async function cancelAppointment(req, res, next) {
  try {
    const id = Number(req.params.id);
    const alasan = req.body?.alasan ? String(req.body.alasan).trim() : null;

    const appt = await Appointment.findByPk(id, {
      include: [{ model: Patient, as: 'patient', attributes: ['id_user'] }],
    });
    if (!appt) return res.status(404).json({ success: false, message: 'Janji temu tidak ditemukan.' });
    if (req.user.role === 'Pasien' && Number(appt.patient.id_user) !== req.user.id_user) {
      return res.status(403).json({ success: false, message: 'Bukan janji temu milik Anda.' });
    }
    if (!['Pasien', 'Admin'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Tidak diizinkan membatalkan janji temu.' });
    }
    if (!['Menunggu', 'Dikonfirmasi'].includes(appt.status)) {
      return res.status(409).json({ success: false, message: 'Status janji temu tidak dapat dibatalkan.' });
    }

    await appt.update({ status: 'Dibatalkan', alasan_batal: alasan });
    const dto = await findAppointmentDto(id);
    res.json({ success: true, message: 'Janji temu berhasil dibatalkan.', data: dto });
  } catch (e) {
    next(e);
  }
}

export async function updateAppointmentStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;

    const appt = await Appointment.findByPk(id, {
      include: [{ model: Doctor, as: 'doctor', attributes: ['id_user'] }],
    });
    if (!appt) return res.status(404).json({ success: false, message: 'Janji temu tidak ditemukan.' });
    if (req.user.role === 'Dokter' && Number(appt.doctor.id_user) !== req.user.id_user) {
      return res.status(403).json({ success: false, message: 'Janji temu ini bukan milik Anda.' });
    }
    if (!VALID_TRANSITIONS[appt.status]?.includes(status)) {
      return res.status(409).json({
        success: false,
        message: `Perubahan status dari ${appt.status} ke ${status} tidak diizinkan.`,
      });
    }

    await appt.update({ status });
    const dto = await findAppointmentDto(id);
    res.json({ success: true, message: 'Status janji temu diperbarui.', data: dto });
  } catch (e) {
    next(e);
  }
}
