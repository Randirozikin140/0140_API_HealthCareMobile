import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import { allowRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  createAppointment,
  listAppointments,
  getAppointmentDetail,
  updateAppointment,
  cancelAppointment,
  updateAppointmentStatus,
} from '../controllers/appointment.controller.js';

const router = Router();
router.use(authenticate);

router.post('/', allowRoles('Pasien'), [
  body().custom((v) => {
    const id = Number(v.idDoctor ?? v.id_doctor);
    const jam = String(v.jamMulai ?? v.jam_mulai ?? '');
    if (!Number.isInteger(id) || id < 1) throw new Error('idDoctor wajib berupa angka valid.');
    if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(jam)) throw new Error('Format jamMulai tidak valid.');
    return true;
  }),
  body('tanggal').isISO8601({ strict: true }),
  body('keluhan').trim().isLength({ min: 3, max: 5000 }),
], validate, createAppointment);

router.get('/', allowRoles('Pasien', 'Dokter', 'Admin'), listAppointments);
router.get('/:id', allowRoles('Pasien', 'Dokter', 'Admin'), [param('id').isInt({ min: 1 })], validate, getAppointmentDetail);

const updateRules = [
  param('id').isInt({ min: 1 }),
  body('tanggal').optional().isISO8601({ strict: true }),
  body('jamMulai').optional().matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/),
  body('keluhan').optional().trim().isLength({ min: 3, max: 5000 }),
];
router.put('/:id', allowRoles('Pasien', 'Admin'), updateRules, validate, updateAppointment);
router.patch('/:id', allowRoles('Pasien', 'Admin'), updateRules, validate, updateAppointment);

router.patch('/:id/cancel', allowRoles('Pasien', 'Admin'), [
  param('id').isInt({ min: 1 }),
  body('alasan').optional({ nullable: true }).isString().isLength({ max: 500 }),
], validate, cancelAppointment);

router.post('/:id/batal', allowRoles('Pasien', 'Admin'), [
  param('id').isInt({ min: 1 }),
  body('alasan').optional({ nullable: true }).isString().isLength({ max: 500 }),
], validate, cancelAppointment);

router.delete('/:id', allowRoles('Pasien', 'Admin'), [param('id').isInt({ min: 1 })], validate, cancelAppointment);

router.patch('/:id/status', allowRoles('Dokter', 'Admin'), [
  param('id').isInt({ min: 1 }),
  body('status').isIn(['Menunggu', 'Dikonfirmasi', 'Selesai', 'Dibatalkan']),
], validate, updateAppointmentStatus);

export default router;
