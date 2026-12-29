import path from 'node:path';
import { Op } from 'sequelize';
import {
  sequelize,
  MedicalRecord,
  MedicalRecordFile,
  Appointment,
  Patient,
  Doctor,
  Specialization,
  User,
} from '../models/index.js';
import { buildPrescriptionPdf } from '../utils/pdf.js';
import { saveUploadedFile, readStoredFile, deleteStoredFile } from '../utils/storage.js';

function mapRecordDto(mr) {
  const appt = mr.appointment;
  return {
    idRecord: Number(mr.id_record),
    idAppointment: Number(mr.id_appointment),
    tanggalPemeriksaan: new Date(mr.tanggal_pemeriksaan).toISOString(),
    diagnosis: mr.diagnosis,
    tindakan: mr.tindakan || null,
    resep: mr.resep || null,
    catatan: mr.catatan || null,
    aksesPasien: Boolean(mr.akses_pasien),
    isArchived: Boolean(mr.is_archived),
    pasien: {
      idPatient: Number(appt.patient.id_patient),
      nama: appt.patient.user.nama,
    },
    dokter: {
      idDoctor: Number(appt.doctor.id_doctor),
      nama: appt.doctor.user.nama,
      namaSpesialisasi: appt.doctor.specialization.nama,
    },
    berkas: (mr.files || []).map((f) => ({
      idFile: Number(f.id_file),
      namaFile: f.nama_file,
      mimeType: f.mime_type,
      ukuranBytes: Number(f.ukuran_bytes),
      storageProvider: f.storage_provider,
      uploadedAt: new Date(f.uploaded_at).toISOString(),
    })),
  };
}

const RECORD_INCLUDE = [
  {
    model: Appointment,
    as: 'appointment',
    include: [
      { model: Patient, as: 'patient', include: [{ model: User, as: 'user', attributes: ['id_user', 'nama'] }] },
      {
        model: Doctor,
        as: 'doctor',
        include: [
          { model: User, as: 'user', attributes: ['id_user', 'nama'] },
          { model: Specialization, as: 'specialization', attributes: ['nama'] },
        ],
      },
    ],
  },
  {
    model: MedicalRecordFile,
    as: 'files',
    required: false,
  },
];

async function fetchRecordById(idRecord, transaction) {
  return MedicalRecord.findByPk(idRecord, {
    include: RECORD_INCLUDE,
    order: [[{ model: MedicalRecordFile, as: 'files' }, 'uploaded_at', 'DESC']],
    transaction,
  });
}

export async function createMedicalRecord(req, res, next) {
  const idAppointment = Number(req.body.idAppointment ?? req.body.id_appointment);
  const tanggalPemeriksaan = req.body.tanggalPemeriksaan ?? req.body.tanggal_pemeriksaan;
  const { diagnosis, tindakan, resep, catatan } = req.body;
  const aksesPasien = req.body.aksesPasien === undefined ? true : Boolean(req.body.aksesPasien);

  try {
    const saved = await sequelize.transaction(async (t) => {
      const appt = await Appointment.findByPk(idAppointment, {
        include: [{ model: Doctor, as: 'doctor', attributes: ['id_doctor', 'id_user'] }],
        lock: t.LOCK.UPDATE,
        transaction: t,
      });
      if (!appt) {
        const err = new Error('Janji temu tidak ditemukan.');
        err.statusCode = 404;
        throw err;
      }
      if (Number(appt.doctor.id_user) !== req.user.id_user) {
        const err = new Error('Anda bukan dokter yang ditugaskan.');
        err.statusCode = 403;
        throw err;
      }

      const created = await MedicalRecord.create(
        {
          id_appointment: idAppointment,
          tanggal_pemeriksaan: new Date(tanggalPemeriksaan),
          diagnosis: diagnosis.trim(),
          tindakan: tindakan || null,
          resep: resep || null,
          catatan: catatan || null,
          akses_pasien: aksesPasien,
        },
        { transaction: t }
      );

      if (['Menunggu', 'Dikonfirmasi'].includes(appt.status)) {
        await appt.update({ status: 'Selesai' }, { transaction: t });
      }
      return fetchRecordById(created.id_record, t);
    });

    res.status(201).json({ success: true, message: 'Rekam medis tersimpan.', data: mapRecordDto(saved) });
  } catch (e) {
    next(e);
  }
}

export async function updateMedicalRecord(req, res, next) {
  try {
    const idRecord = Number(req.params.id);
    const found = await fetchRecordById(idRecord);
    if (!found) return res.status(404).json({ success: false, message: 'Rekam medis tidak ditemukan.' });
    if (Number(found.appointment.doctor.id_user) !== req.user.id_user) {
      return res.status(403).json({ success: false, message: 'Hanya dokter penulis yang dapat mengubah rekam medis.' });
    }

    const { diagnosis, tindakan, resep, catatan, aksesPasien } = req.body;
    const updates = {};
    if (diagnosis !== undefined) updates.diagnosis = diagnosis.trim();
    if (tindakan !== undefined) updates.tindakan = tindakan;
    if (resep !== undefined) updates.resep = resep;
    if (catatan !== undefined) updates.catatan = catatan;
    if (aksesPasien !== undefined) updates.akses_pasien = Boolean(aksesPasien);

    await found.update(updates);
    const updated = await fetchRecordById(idRecord);
    res.json({ success: true, message: 'Rekam medis diperbarui.', data: mapRecordDto(updated) });
  } catch (e) {
    next(e);
  }
}

export async function archiveMedicalRecord(req, res, next) {
  try {
    const idRecord = Number(req.params.id);
    const found = await fetchRecordById(idRecord);
    if (!found) return res.status(404).json({ success: false, message: 'Rekam medis tidak ditemukan.' });
    if (Number(found.appointment.doctor.id_user) !== req.user.id_user) {
      return res.status(403).json({ success: false, message: 'Hanya dokter penulis yang dapat mengarsipkan rekam medis.' });
    }

    // Soft-delete / arsip (FR-MED-06: tidak dihapus permanen agar audit terjaga)
    await found.update({ is_archived: true, archived_at: new Date(), akses_pasien: false });
    res.json({ success: true, message: 'Rekam medis berhasil diarsipkan.', data: { idRecord, isArchived: true } });
  } catch (e) {
    next(e);
  }
}

export async function listMedicalRecords(req, res, next) {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit || 50), 1), 100);
    const where = { is_archived: false };

    if (req.user.role === 'Pasien') {
      where['$appointment.patient.id_user$'] = req.user.id_user;
      where.akses_pasien = true;
    } else if (req.user.role === 'Dokter') {
      where['$appointment.doctor.id_user$'] = req.user.id_user;
    }

    if (req.query.q && String(req.query.q).trim()) {
      const like = `%${String(req.query.q).trim()}%`;
      where[Op.or] = [
        { diagnosis: { [Op.iLike]: like } },
        { tindakan: { [Op.iLike]: like } },
        { resep: { [Op.iLike]: like } },
        { '$appointment.patient.user.nama$': { [Op.iLike]: like } },
        { '$appointment.doctor.user.nama$': { [Op.iLike]: like } },
      ];
    }

    const rows = await MedicalRecord.findAll({
      where,
      include: [RECORD_INCLUDE[0]], // list ringkas 1:1 agar LIMIT akurat tanpa duplikasi baris hasMany files
      order: [['tanggal_pemeriksaan', 'DESC']],
      limit,
      subQuery: false,
    });

    res.json({
      success: true,
      message: 'Daftar rekam medis dimuat.',
      data: { items: rows.map(mapRecordDto), limit, nextCursor: null },
    });
  } catch (e) {
    next(e);
  }
}

export async function getMedicalRecordDetail(req, res, next) {
  try {
    const idRecord = Number(req.params.id);
    const found = await fetchRecordById(idRecord);
    if (!found || found.is_archived) {
      return res.status(404).json({ success: false, message: 'Rekam medis tidak ditemukan.' });
    }
    const allowed =
      (req.user.role === 'Pasien' &&
        Number(found.appointment.patient.id_user) === req.user.id_user &&
        found.akses_pasien) ||
      (req.user.role === 'Dokter' && Number(found.appointment.doctor.id_user) === req.user.id_user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Anda tidak memiliki akses ke rekam medis ini.' });
    }
    res.json({ success: true, message: 'Detail rekam medis dimuat.', data: mapRecordDto(found) });
  } catch (e) {
    next(e);
  }
}

export async function uploadRecordFile(req, res, next) {
  try {
    const found = await fetchRecordById(Number(req.params.id));
    if (!found || found.is_archived) {
      return res.status(404).json({ success: false, message: 'Rekam medis tidak ditemukan.' });
    }
    if (Number(found.appointment.doctor.id_user) !== req.user.id_user) {
      return res.status(403).json({
        success: false,
        message: 'Hanya dokter penanggung jawab yang dapat mengunggah dokumen.',
      });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'File PDF/JPG/PNG wajib diunggah.' });
    }

    const stored = await saveUploadedFile({
      originalName: req.file.originalname,
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      idRecord: found.id_record,
    });

    const created = await MedicalRecordFile.create({
      id_record: found.id_record,
      nama_file: req.file.originalname,
      storage_path: stored.storagePath,
      storage_provider: stored.storageProvider,
      mime_type: req.file.mimetype,
      ukuran_bytes: req.file.size,
    });

    res.status(201).json({
      success: true,
      message: 'Dokumen berhasil diunggah.',
      data: {
        idFile: Number(created.id_file),
        namaFile: created.nama_file,
        mimeType: created.mime_type,
        ukuranBytes: Number(created.ukuran_bytes),
        storageProvider: created.storage_provider,
        uploadedAt: new Date(created.uploaded_at).toISOString(),
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function downloadRecordFile(req, res, next) {
  try {
    const f = await MedicalRecordFile.findByPk(Number(req.params.fileId), {
      include: [{ model: MedicalRecord, as: 'medicalRecord', include: RECORD_INCLUDE }],
    });
    if (!f || f.medicalRecord.is_archived) {
      return res.status(404).json({ success: false, message: 'Dokumen tidak ditemukan.' });
    }

    const mr = f.medicalRecord;
    const allowed =
      (req.user.role === 'Pasien' &&
        Number(mr.appointment.patient.id_user) === req.user.id_user &&
        mr.akses_pasien) ||
      (req.user.role === 'Dokter' && Number(mr.appointment.doctor.id_user) === req.user.id_user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Tidak memiliki akses ke dokumen ini.' });
    }

    const buffer = await readStoredFile(f);
    res.setHeader('Content-Type', f.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${path.basename(f.nama_file)}"`);
    res.send(buffer);
  } catch (e) {
    next(e);
  }
}

export async function deleteRecordFile(req, res, next) {
  try {
    const f = await MedicalRecordFile.findByPk(Number(req.params.fileId), {
      include: [{ model: MedicalRecord, as: 'medicalRecord', include: RECORD_INCLUDE }],
    });
    if (!f) return res.status(404).json({ success: false, message: 'Dokumen tidak ditemukan.' });
    if (Number(f.medicalRecord.appointment.doctor.id_user) !== req.user.id_user) {
      return res.status(403).json({ success: false, message: 'Hanya dokter penulis yang dapat menghapus dokumen.' });
    }

    await deleteStoredFile(f);
    await f.destroy();
    res.json({ success: true, message: 'Dokumen berhasil dihapus.', data: null });
  } catch (e) {
    next(e);
  }
}

export async function downloadPrescriptionPdf(req, res, next) {
  try {
    const idRecord = Number(req.params.id);
    const found = await fetchRecordById(idRecord);
    if (!found || found.is_archived) {
      return res.status(404).json({ success: false, message: 'Rekam medis tidak ditemukan.' });
    }
    const allowed =
      (req.user.role === 'Pasien' &&
        Number(found.appointment.patient.id_user) === req.user.id_user &&
        found.akses_pasien) ||
      (req.user.role === 'Dokter' && Number(found.appointment.doctor.id_user) === req.user.id_user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Anda tidak berwenang mengunduh resep ini.' });
    }

    const pdfBuffer = buildPrescriptionPdf({
      idRecord: found.id_record,
      tanggal: new Date(found.tanggal_pemeriksaan).toISOString().slice(0, 16).replace('T', ' '),
      namaPasien: found.appointment.patient.user.nama,
      namaDokter: found.appointment.doctor.user.nama,
      spesialisasi: found.appointment.doctor.specialization.nama,
      diagnosis: found.diagnosis,
      tindakan: found.tindakan,
      resep: found.resep,
      catatan: found.catatan,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="resep-${idRecord}.pdf"`);
    res.send(pdfBuffer);
  } catch (e) {
    next(e);
  }
}
