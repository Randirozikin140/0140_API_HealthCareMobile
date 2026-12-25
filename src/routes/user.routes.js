import { Router } from 'express';
import { body } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { getMe, updateMe } from '../controllers/user.controller.js';

const router = Router();
router.use(authenticate);
router.get('/me', getMe);
router.patch('/me', [
  body('nama').optional().trim().isLength({ min: 2, max: 120 }),
  body('nomorTelepon').optional().isString().isLength({ max: 25 }),
  body('tanggalLahir').optional().isISO8601({ strict: true }),
  body('alamat').optional().isString().isLength({ max: 1000 }),
  body('golonganDarah').optional().isIn(['A', 'B', 'AB', 'O', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
], validate, updateMe);

export default router;
