import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { body, param } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import { allowRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  createMedicalRecord,
  updateMedicalRecord,
  listMedicalRecords,
  getMedicalRecordDetail,
  uploadRecordFile,
  downloadRecordFile,
  downloadPrescriptionPdf,
} from '../controllers/medical.controller.js';

const router = Router();
const storageDir = process.env.VERCEL
  ? path.join('/tmp', 'medical-records')
  : path.resolve('storage/medical-records');
try {
  fs.mkdirSync(storageDir, { recursive: true });
} catch {
  // Ignore on read-only serverless init; handled on upload.
}

const upload = multer({
  storage: multer.diskStorage({
    destination: storageDir,
    filename: (req, file, cb) =>
      cb(null, `${Date.now()}-${Math.random().toString(16).slice(2)}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    cb(null, ['application/pdf', 'image/jpeg', 'image/png'].includes(file.mimetype)),
});

const acceptSingleFile = (req, res, next) => {
  const middleware = upload.fields([
    { name: 'berkas', maxCount: 1 },
    { name: 'file', maxCount: 1 },
  ]);
  middleware(req, res, (err) => {
    if (err) return res.status(400).json({ success: false, message: 'Gagal memproses berkas unggahan.' });
    req.file = req.files?.berkas?.[0] || req.files?.file?.[0] || null;
    next();
  });
};

router.use(authenticate);

// Admin sengaja TIDAK diizinkan mengakses isi klinis rekam medis (SRS 2.3 & FR-MED-09).
router.get('/', allowRoles('Pasien', 'Dokter'), listMedicalRecords);
router.get('/:id/resep', allowRoles('Pasien', 'Dokter'), [param('id').isInt({ min: 1 })], validate, downloadPrescriptionPdf);
router.get('/files/:fileId/download', allowRoles('Pasien', 'Dokter'), [param('fileId').isInt({ min: 1 })], validate, downloadRecordFile);
router.get('/files/:fileId', allowRoles('Pasien', 'Dokter'), [param('fileId').isInt({ min: 1 })], validate, downloadRecordFile);
router.get('/:id', allowRoles('Pasien', 'Dokter'), [param('id').isInt({ min: 1 })], validate, getMedicalRecordDetail);

router.post('/', allowRoles('Dokter'), [
  body().custom((v) => {
    const id = Number(v.idAppointment ?? v.id_appointment);
    const tgl = String(v.tanggalPemeriksaan ?? v.tanggal_pemeriksaan ?? '');
    if (!Number.isInteger(id) || id < 1) throw new Error('idAppointment tidak valid.');
    if (!tgl) throw new Error('tanggalPemeriksaan wajib diisi.');
    return true;
  }),
  body('diagnosis').trim().isLength({ min: 2, max: 10000 }),
  body('tindakan').optional({ nullable: true }).isString().isLength({ max: 10000 }),
  body('resep').optional({ nullable: true }).isString().isLength({ max: 10000 }),
  body('catatan').optional({ nullable: true }).isString().isLength({ max: 10000 }),
  body('aksesPasien').optional().isBoolean(),
], validate, createMedicalRecord);

router.patch('/:id', allowRoles('Dokter'), [
  param('id').isInt({ min: 1 }),
  body('diagnosis').optional().trim().isLength({ min: 2, max: 10000 }),
  body('tindakan').optional({ nullable: true }).isString().isLength({ max: 10000 }),
  body('resep').optional({ nullable: true }).isString().isLength({ max: 10000 }),
  body('catatan').optional({ nullable: true }).isString().isLength({ max: 10000 }),
  body('aksesPasien').optional().isBoolean(),
], validate, updateMedicalRecord);

router.post('/:id/files', allowRoles('Dokter'), [param('id').isInt({ min: 1 })], validate, acceptSingleFile, uploadRecordFile);

export default router;
