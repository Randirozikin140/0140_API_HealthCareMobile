import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import { allowRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  createAppointment,
  listAppointments,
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

router.patch('/:id/cancel', allowRoles('Pasien', 'Admin'), [
  param('id').isInt({ min: 1 }),
  body('alasan').optional({ nullable: true }).isString().isLength({ max: 500 }),
], validate, cancelAppointment);

router.post('/:id/batal', allowRoles('Pasien', 'Admin'), [
  param('id').isInt({ min: 1 }),
  body('alasan').optional({ nullable: true }).isString().isLength({ max: 500 }),
], validate, cancelAppointment);

router.patch('/:id/status', allowRoles('Dokter', 'Admin'), [
  param('id').isInt({ min: 1 }),
  body('status').isIn(['Menunggu', 'Dikonfirmasi', 'Selesai', 'Dibatalkan']),
], validate, updateAppointmentStatus);

export default router;
