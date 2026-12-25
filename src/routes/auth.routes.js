import { Router } from 'express';
import { body } from 'express-validator';
import { register, login, refresh, logout } from '../controllers/auth.controller.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.post('/register', [
  body('nama').trim().isLength({ min: 2, max: 120 }),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8, max: 128 }),
  body('nomorTelepon').optional().isString().isLength({ max: 25 }),
  body('nomor_telepon').optional().isString().isLength({ max: 25 }),
], validate, register);

router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 1, max: 128 }),
], validate, login);

router.post('/refresh', [body('refreshToken').isString().notEmpty()], validate, refresh);
router.post('/logout', authenticate, [body('refreshToken').optional().isString()], validate, logout);

export default router;
