import { Router } from 'express';
import { param, query } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  listPolyclinics,
  listSpecializations,
  listDoctors,
  getDoctorDetail,
  getDoctorAvailability,
} from '../controllers/catalog.controller.js';

const router = Router();
router.use(authenticate);

router.get('/polyclinics', listPolyclinics);
router.get('/specializations', listSpecializations);
router.get('/doctors', [
  query('idPolyclinic').optional().isInt({ min: 1 }),
  query('idSpecialization').optional().isInt({ min: 1 }),
  query('q').optional().isString().isLength({ max: 100 }),
], validate, listDoctors);
router.get('/doctors/:id', [param('id').isInt({ min: 1 })], validate, getDoctorDetail);
router.get('/doctors/:id/availability', [
  param('id').isInt({ min: 1 }),
  query('tanggal').isISO8601({ strict: true }),
], validate, getDoctorAvailability);

export default router;
