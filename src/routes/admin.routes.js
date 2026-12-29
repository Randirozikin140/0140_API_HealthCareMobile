import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import { allowRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  getSummary,
  listAllPolyclinics,
  getPolyclinicDetail,
  createPolyclinic,
  updatePolyclinic,
  deletePolyclinic,
  listAllSpecializations,
  getSpecializationDetail,
  createSpecialization,
  updateSpecialization,
  deleteSpecialization,
  listAllDoctors,
  getAdminDoctorDetail,
  createDoctor,
  updateDoctor,
  deleteDoctor,
  listSchedules,
  createSchedule,
  updateSchedule,
  deleteSchedule,
  listPatients,
  getPatientDetail,
  createPatient,
  updatePatient,
  deletePatient,
} from '../controllers/admin.controller.js';

const router = Router();
router.use(authenticate, allowRoles('Admin'));

router.get('/ringkasan', getSummary);

// === Poliklinik (CRUDS) ===
router.get('/polyclinics', listAllPolyclinics);
router.get('/polyclinics/:id', [param('id').isInt({ min: 1 })], validate, getPolyclinicDetail);
router.post('/polyclinics', [
  body('nama').trim().isLength({ min: 2, max: 100 }),
  body('deskripsi').optional({ nullable: true }).isString().isLength({ max: 1000 }),
], validate, createPolyclinic);
const poliUpdateRules = [
  param('id').isInt({ min: 1 }),
  body('nama').optional().trim().isLength({ min: 2, max: 100 }),
  body('deskripsi').optional({ nullable: true }).isString().isLength({ max: 1000 }),
  body('statusAktif').optional().isBoolean(),
];
router.put('/polyclinics/:id', poliUpdateRules, validate, updatePolyclinic);
router.patch('/polyclinics/:id', poliUpdateRules, validate, updatePolyclinic);
router.delete('/polyclinics/:id', [param('id').isInt({ min: 1 })], validate, deletePolyclinic);

// === Spesialisasi (CRUDS) ===
router.get('/specializations', listAllSpecializations);
router.get('/specializations/:id', [param('id').isInt({ min: 1 })], validate, getSpecializationDetail);
router.post('/specializations', [
  body('nama').trim().isLength({ min: 2, max: 100 }),
  body('deskripsi').optional({ nullable: true }).isString().isLength({ max: 1000 }),
], validate, createSpecialization);
const specUpdateRules = [
  param('id').isInt({ min: 1 }),
  body('nama').optional().trim().isLength({ min: 2, max: 100 }),
  body('deskripsi').optional({ nullable: true }).isString().isLength({ max: 1000 }),
  body('statusAktif').optional().isBoolean(),
];
router.put('/specializations/:id', specUpdateRules, validate, updateSpecialization);
router.patch('/specializations/:id', specUpdateRules, validate, updateSpecialization);
router.delete('/specializations/:id', [param('id').isInt({ min: 1 })], validate, deleteSpecialization);

// === Dokter (CRUDS) ===
router.get('/doctors', listAllDoctors);
router.get('/doctors/:id', [param('id').isInt({ min: 1 })], validate, getAdminDoctorDetail);
router.post('/doctors', [
  body('nama').trim().isLength({ min: 2, max: 120 }),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8, max: 128 }),
  body('nomorTelepon').optional({ nullable: true }).isString().isLength({ max: 25 }),
  body('idPolyclinic').isInt({ min: 1 }),
  body('idSpecialization').isInt({ min: 1 }),
  body('nomorLisensi').trim().isLength({ min: 3, max: 50 }),
  body('bio').optional({ nullable: true }).isString().isLength({ max: 2000 }),
  body('pengalamanTahun').optional().isInt({ min: 0, max: 80 }),
], validate, createDoctor);
const docUpdateRules = [
  param('id').isInt({ min: 1 }),
  body('nama').optional().trim().isLength({ min: 2, max: 120 }),
  body('nomorTelepon').optional({ nullable: true }).isString().isLength({ max: 25 }),
  body('idPolyclinic').optional().isInt({ min: 1 }),
  body('idSpecialization').optional().isInt({ min: 1 }),
  body('nomorLisensi').optional().trim().isLength({ min: 3, max: 50 }),
  body('bio').optional({ nullable: true }).isString().isLength({ max: 2000 }),
  body('pengalamanTahun').optional().isInt({ min: 0, max: 80 }),
  body('statusAktif').optional().isBoolean(),
];
router.put('/doctors/:id', docUpdateRules, validate, updateDoctor);
router.patch('/doctors/:id', docUpdateRules, validate, updateDoctor);
router.delete('/doctors/:id', [param('id').isInt({ min: 1 })], validate, deleteDoctor);

// === Jadwal Dokter (CRUDS) ===
router.get('/schedules', listSchedules);
router.post('/schedules', [
  body('idDoctor').isInt({ min: 1 }),
  body('hari').isInt({ min: 1, max: 7 }),
  body('jamMulai').matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/),
  body('jamSelesai').matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/),
  body('durasiSlotMenit').isInt({ min: 5, max: 240 }),
], validate, createSchedule);
const schedUpdateRules = [
  param('id').isInt({ min: 1 }),
  body('hari').optional().isInt({ min: 1, max: 7 }),
  body('jamMulai').optional().matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/),
  body('jamSelesai').optional().matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/),
  body('durasiSlotMenit').optional().isInt({ min: 5, max: 240 }),
  body('statusAktif').optional().isBoolean(),
];
router.put('/schedules/:id', schedUpdateRules, validate, updateSchedule);
router.patch('/schedules/:id', schedUpdateRules, validate, updateSchedule);
router.delete('/schedules/:id', [param('id').isInt({ min: 1 })], validate, deleteSchedule);

// === Pasien (CRUDS) ===
router.get('/patients', listPatients);
router.get('/patients/:id', [param('id').isInt({ min: 1 })], validate, getPatientDetail);
router.post('/patients', [
  body('nama').trim().isLength({ min: 2, max: 120 }),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8, max: 128 }),
  body('nomorTelepon').optional({ nullable: true }).isString().isLength({ max: 25 }),
  body('tanggalLahir').optional({ nullable: true }).isISO8601({ strict: true }),
  body('alamat').optional({ nullable: true }).isString().isLength({ max: 1000 }),
  body('golonganDarah').optional({ nullable: true }).isIn(['A', 'B', 'AB', 'O', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
], validate, createPatient);
const patUpdateRules = [
  param('id').isInt({ min: 1 }),
  body('nama').optional().trim().isLength({ min: 2, max: 120 }),
  body('nomorTelepon').optional({ nullable: true }).isString().isLength({ max: 25 }),
  body('statusAkun').optional().isIn(['Aktif', 'Nonaktif', 'Diblokir']),
  body('tanggalLahir').optional({ nullable: true }).isISO8601({ strict: true }),
  body('alamat').optional({ nullable: true }).isString().isLength({ max: 1000 }),
  body('golonganDarah').optional({ nullable: true }).isIn(['A', 'B', 'AB', 'O', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
];
router.put('/patients/:id', patUpdateRules, validate, updatePatient);
router.patch('/patients/:id', patUpdateRules, validate, updatePatient);
router.delete('/patients/:id', [param('id').isInt({ min: 1 })], validate, deletePatient);

export default router;
