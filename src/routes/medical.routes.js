import { Router } from 'express';
import multer from 'multer';
import { body, param } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import { allowRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  createMedicalRecord,
  updateMedicalRecord,
  archiveMedicalRecord,
  listMedicalRecords,
  getMedicalRecordDetail,
  uploadRecordFile,
  downloadRecordFile,
  deleteRecordFile,
  downloadPrescriptionPdf,
} from '../controllers/medical.controller.js';

const router = Router();

// memoryStorage() agar kompatibel di Vercel serverless & dapat langsung diteruskan ke Supabase Storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 }, // aman di bawah batas payload 4.5 MB Vercel Functions
  fileFilter: (req, file, cb) =>
    cb(null, ['application/pdf', 'image/jpeg', 'image/png'].includes(file.mimetype)),
});

const acceptSingleFile = (req, res, next) => {
  const middleware = upload.fields([
    { name: 'berkas', maxCount: 1 },
    { name: 'file', maxCount: 1 },
  ]);
  middleware(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: 'Gagal memproses berkas unggahan (maks. 4 MB; format PDF/JPG/PNG).',
      });
    }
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
router.delete('/files/:fileId', allowRoles('Dokter'), [param('fileId').isInt({ min: 1 })], validate, deleteRecordFile);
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

const updateRules = [
  param('id').isInt({ min: 1 }),
  body('diagnosis').optional().trim().isLength({ min: 2, max: 10000 }),
  body('tindakan').optional({ nullable: true }).isString().isLength({ max: 10000 }),
  body('resep').optional({ nullable: true }).isString().isLength({ max: 10000 }),
  body('catatan').optional({ nullable: true }).isString().isLength({ max: 10000 }),
  body('aksesPasien').optional().isBoolean(),
];
router.put('/:id', allowRoles('Dokter'), updateRules, validate, updateMedicalRecord);
router.patch('/:id', allowRoles('Dokter'), updateRules, validate, updateMedicalRecord);
router.delete('/:id', allowRoles('Dokter'), [param('id').isInt({ min: 1 })], validate, archiveMedicalRecord);

router.post('/:id/files', allowRoles('Dokter'), [param('id').isInt({ min: 1 })], validate, acceptSingleFile, uploadRecordFile);

export default router;
