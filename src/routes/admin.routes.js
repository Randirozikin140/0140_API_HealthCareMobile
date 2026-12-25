import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import { allowRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  getSummary,
  listAllPolyclinics,
  createPolyclinic,
  updatePolyclinic,
  listAllDoctors,
  updateDoctorStatus,
  listPatients,
} from '../controllers/admin.controller.js';

const router = Router();
router.use(authenticate, allowRoles('Admin'));

router.get('/ringkasan', getSummary);
router.get('/polyclinics', listAllPolyclinics);
router.post('/polyclinics', [
  body('nama').trim().isLength({ min: 2, max: 100 }),
  body('deskripsi').optional().isString().isLength({ max: 1000 }),
], validate, createPolyclinic);
router.patch('/polyclinics/:id', [
  param('id').isInt({ min: 1 }),
  body('nama').optional().trim().isLength({ min: 2, max: 100 }),
  body('deskripsi').optional().isString().isLength({ max: 1000 }),
  body('statusAktif').optional().isBoolean(),
], validate, updatePolyclinic);
router.get('/doctors', listAllDoctors);
router.patch('/doctors/:id', [
  param('id').isInt({ min: 1 }),
  body('statusAktif').isBoolean(),
], validate, updateDoctorStatus);
router.get('/patients', listPatients);

export default router;
