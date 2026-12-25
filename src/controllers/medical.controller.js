import fs from 'node:fs/promises';
import path from 'node:path';
import pool from '../config/db.js';
import { buildPrescriptionPdf } from '../utils/pdf.js';

function mapRecordDto(r, files = []) {
  return {
    idRecord: r.id_record,
    idAppointment: r.id_appointment,
    tanggalPemeriksaan: String(r.tanggal_pemeriksaan),
    diagnosis: r.diagnosis,
    tindakan: r.tindakan || null,
    resep: r.resep || null,
    catatan: r.catatan || null,
    aksesPasien: Boolean(r.akses_pasien),
    pasien: { idPatient: r.id_patient, nama: r.nama_pasien },
    dokter: { idDoctor: r.id_doctor, nama: r.nama_dokter, namaSpesialisasi: r.nama_spesialisasi },
    berkas: files.map((f) => ({
      idFile: f.id_file,
      namaFile: f.nama_file,
      mimeType: f.mime_type,
      ukuranBytes: Number(f.ukuran_bytes),
      uploadedAt: String(f.uploaded_at),
    })),
  };
}

async function fetchRecordWithFiles(idRecord) {
  const [rows] = await pool.execute(
    `SELECT mr.*, a.id_patient, a.id_doctor,
            p.id_user AS patient_user, pu.nama AS nama_pasien,
            d.id_user AS doctor_user, du.nama AS nama_dokter,
            spec.nama AS nama_spesialisasi
     FROM medical_records mr
     JOIN appointments a ON a.id_appointment = mr.id_appointment
     JOIN patients p ON p.id_patient = a.id_patient
     JOIN users pu ON pu.id_user = p.id_user
     JOIN doctors d ON d.id_doctor = a.id_doctor
     JOIN users du ON du.id_user = d.id_user
     JOIN specializations spec ON spec.id_specialization = d.id_specialization
     WHERE mr.id_record = ? LIMIT 1`,
    [idRecord]
  );
  const record = rows[0];
  if (!record) return null;
  const [files] = await pool.execute(
    'SELECT id_file, nama_file, mime_type, ukuran_bytes, uploaded_at FROM medical_record_files WHERE id_record = ? ORDER BY uploaded_at DESC',
    [idRecord]
  );
  return { raw: record, dto: mapRecordDto(record, files) };
}

export async function createMedicalRecord(req, res, next) {
  const idAppointment = Number(req.body.idAppointment ?? req.body.id_appointment);
  const tanggalPemeriksaan = req.body.tanggalPemeriksaan ?? req.body.tanggal_pemeriksaan;
  const { diagnosis, tindakan, resep, catatan } = req.body;
  const aksesPasien = req.body.aksesPasien === undefined ? 1 : (req.body.aksesPasien ? 1 : 0);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute(
      `SELECT a.id_appointment, d.id_doctor, d.id_user AS doctor_user
       FROM appointments a
       JOIN doctors d ON d.id_doctor = a.id_doctor
       WHERE a.id_appointment = ? FOR UPDATE`,
      [idAppointment]
    );
    const a = rows[0];
    if (!a) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Janji temu tidak ditemukan.' });
    }
    if (a.doctor_user !== req.user.id_user) {
      await conn.rollback();
      return res.status(403).json({ success: false, message: 'Anda bukan dokter yang ditugaskan.' });
    }
    const [result] = await conn.execute(
      `INSERT INTO medical_records (id_appointment, tanggal_pemeriksaan, diagnosis, tindakan, resep, catatan, akses_pasien)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [idAppointment, tanggalPemeriksaan, diagnosis.trim(), tindakan || null, resep || null, catatan || null, aksesPasien]
    );
    await conn.execute(
      "UPDATE appointments SET status = 'Selesai' WHERE id_appointment = ? AND status IN ('Menunggu', 'Dikonfirmasi')",
      [idAppointment]
    );
    await conn.commit();
    const saved = await fetchRecordWithFiles(result.insertId);
    res.status(201).json({ success: true, message: 'Rekam medis tersimpan.', data: saved.dto });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
}

export async function updateMedicalRecord(req, res, next) {
  try {
    const idRecord = Number(req.params.id);
    const found = await fetchRecordWithFiles(idRecord);
    if (!found) return res.status(404).json({ success: false, message: 'Rekam medis tidak ditemukan.' });
    if (found.raw.doctor_user !== req.user.id_user) {
      return res.status(403).json({ success: false, message: 'Hanya dokter penulis yang dapat mengubah rekam medis.' });
    }
    const { diagnosis, tindakan, resep, catatan, aksesPasien } = req.body;
    await pool.execute(
      `UPDATE medical_records
       SET diagnosis = COALESCE(?, diagnosis),
           tindakan = COALESCE(?, tindakan),
           resep = COALESCE(?, resep),
           catatan = COALESCE(?, catatan),
           akses_pasien = COALESCE(?, akses_pasien)
       WHERE id_record = ?`,
      [
        diagnosis !== undefined ? diagnosis.trim() : null,
        tindakan !== undefined ? tindakan : null,
        resep !== undefined ? resep : null,
        catatan !== undefined ? catatan : null,
        aksesPasien !== undefined ? (aksesPasien ? 1 : 0) : null,
        idRecord,
      ]
    );
    const updated = await fetchRecordWithFiles(idRecord);
    res.json({ success: true, message: 'Rekam medis diperbarui.', data: updated.dto });
  } catch (e) { next(e); }
}

export async function listMedicalRecords(req, res, next) {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit || 50), 1), 100);
    let sql = `SELECT mr.*, a.id_patient, a.id_doctor,
                      p.id_user AS patient_user, pu.nama AS nama_pasien,
                      d.id_user AS doctor_user, du.nama AS nama_dokter,
                      spec.nama AS nama_spesialisasi
               FROM medical_records mr
               JOIN appointments a ON a.id_appointment = mr.id_appointment
               JOIN patients p ON p.id_patient = a.id_patient
               JOIN users pu ON pu.id_user = p.id_user
               JOIN doctors d ON d.id_doctor = a.id_doctor
               JOIN users du ON du.id_user = d.id_user
               JOIN specializations spec ON spec.id_specialization = d.id_specialization`;
    const params = [];
    if (req.user.role === 'Pasien') {
      sql += ' WHERE p.id_user = ? AND mr.akses_pasien = 1';
      params.push(req.user.id_user);
    } else if (req.user.role === 'Dokter') {
      sql += ' WHERE d.id_user = ?';
      params.push(req.user.id_user);
    }
    sql += ` ORDER BY mr.tanggal_pemeriksaan DESC LIMIT ${limit}`;
    const [rows] = await pool.execute(sql, params);
    res.json({
      success: true,
      message: 'Daftar rekam medis dimuat.',
      data: { items: rows.map((r) => mapRecordDto(r, [])), limit, nextCursor: null },
    });
  } catch (e) { next(e); }
}

export async function getMedicalRecordDetail(req, res, next) {
  try {
    const idRecord = Number(req.params.id);
    const found = await fetchRecordWithFiles(idRecord);
    if (!found) return res.status(404).json({ success: false, message: 'Rekam medis tidak ditemukan.' });
    const allowed =
      (req.user.role === 'Pasien' && found.raw.patient_user === req.user.id_user && found.raw.akses_pasien === 1) ||
      (req.user.role === 'Dokter' && found.raw.doctor_user === req.user.id_user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Anda tidak memiliki akses ke rekam medis ini.' });
    }
    res.json({ success: true, message: 'Detail rekam medis dimuat.', data: found.dto });
  } catch (e) { next(e); }
}

export async function uploadRecordFile(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT mr.id_record, d.id_user AS doctor_user
       FROM medical_records mr
       JOIN appointments a ON a.id_appointment = mr.id_appointment
       JOIN doctors d ON d.id_doctor = a.id_doctor
       WHERE mr.id_record = ?`,
      [Number(req.params.id)]
    );
    const record = rows[0];
    if (!record) return res.status(404).json({ success: false, message: 'Rekam medis tidak ditemukan.' });
    if (record.doctor_user !== req.user.id_user) {
      return res.status(403).json({ success: false, message: 'Hanya dokter penanggung jawab yang dapat mengunggah dokumen.' });
    }
    if (!req.file) return res.status(400).json({ success: false, message: 'File PDF/JPG/PNG wajib diunggah.' });
    const [ins] = await pool.execute(
      'INSERT INTO medical_record_files (id_record, nama_file, storage_path, mime_type, ukuran_bytes) VALUES (?, ?, ?, ?, ?)',
      [record.id_record, req.file.originalname, req.file.path, req.file.mimetype, req.file.size]
    );
    res.status(201).json({
      success: true,
      message: 'Dokumen berhasil diunggah.',
      data: {
        idFile: ins.insertId,
        namaFile: req.file.originalname,
        mimeType: req.file.mimetype,
        ukuranBytes: req.file.size,
        uploadedAt: new Date().toISOString(),
      },
    });
  } catch (e) { next(e); }
}

export async function downloadRecordFile(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT f.*, mr.akses_pasien, p.id_user AS patient_user, d.id_user AS doctor_user
       FROM medical_record_files f
       JOIN medical_records mr ON mr.id_record = f.id_record
       JOIN appointments a ON a.id_appointment = mr.id_appointment
       JOIN patients p ON p.id_patient = a.id_patient
       JOIN doctors d ON d.id_doctor = a.id_doctor
       WHERE f.id_file = ?`,
      [Number(req.params.fileId)]
    );
    const f = rows[0];
    if (!f) return res.status(404).json({ success: false, message: 'Dokumen tidak ditemukan.' });
    const allowed =
      (req.user.role === 'Pasien' && f.patient_user === req.user.id_user && f.akses_pasien === 1) ||
      (req.user.role === 'Dokter' && f.doctor_user === req.user.id_user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Tidak memiliki akses ke dokumen ini.' });
    }
    await fs.access(f.storage_path);
    res.download(f.storage_path, path.basename(f.nama_file));
  } catch (e) { next(e); }
}

export async function downloadPrescriptionPdf(req, res, next) {
  try {
    const idRecord = Number(req.params.id);
    const found = await fetchRecordWithFiles(idRecord);
    if (!found) return res.status(404).json({ success: false, message: 'Rekam medis tidak ditemukan.' });
    const allowed =
      (req.user.role === 'Pasien' && found.raw.patient_user === req.user.id_user && found.raw.akses_pasien === 1) ||
      (req.user.role === 'Dokter' && found.raw.doctor_user === req.user.id_user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Anda tidak berwenang mengunduh resep ini.' });
    }
    const pdfBuffer = buildPrescriptionPdf({
      idRecord: found.raw.id_record,
      tanggal: String(found.raw.tanggal_pemeriksaan),
      namaPasien: found.raw.nama_pasien,
      namaDokter: found.raw.nama_dokter,
      spesialisasi: found.raw.nama_spesialisasi,
      diagnosis: found.raw.diagnosis,
      tindakan: found.raw.tindakan,
      resep: found.raw.resep,
      catatan: found.raw.catatan,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="resep-${idRecord}.pdf"`);
    res.send(pdfBuffer);
  } catch (e) { next(e); }
}
