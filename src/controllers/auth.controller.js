import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { Op } from 'sequelize';
import { sequelize, Role, User, Patient, Doctor, RefreshToken } from '../models/index.js';
import { createAccessToken, createRefreshToken, hashToken } from '../utils/tokens.js';

const BCRYPT_ROUNDS = Number(process.env.BCRYPT_ROUNDS || 10);

export function mapUserDto(u) {
  return {
    id: Number(u.id_user),
    nama: u.nama,
    email: u.email,
    nomorTelepon: u.nomor_telepon || null,
    role: u.role?.nama_role || null,
    statusAkun: u.status_akun,
    idPatient: u.patient ? Number(u.patient.id_patient) : null,
    idDoctor: u.doctor ? Number(u.doctor.id_doctor) : null,
    tanggalLahir: u.patient?.tanggal_lahir || null,
    alamat: u.patient?.alamat || null,
    golonganDarah: u.patient?.golongan_darah || null,
  };
}

export async function findFullUserById(idUser, transaction) {
  return User.findByPk(idUser, {
    include: [
      { model: Role, as: 'role', attributes: ['id_role', 'nama_role'] },
      { model: Patient, as: 'patient' },
      { model: Doctor, as: 'doctor', attributes: ['id_doctor'] },
    ],
    transaction,
  });
}

export async function register(req, res, next) {
  const { nama, email, password } = req.body;
  const nomorTelepon = req.body.nomorTelepon ?? req.body.nomor_telepon ?? null;
  const normalizedEmail = String(email).trim().toLowerCase();

  try {
    const exists = await User.findOne({ where: { email: normalizedEmail }, attributes: ['id_user'] });
    if (exists) {
      return res.status(409).json({ success: false, message: 'Email sudah digunakan.' });
    }

    const pasienRole = await Role.findOne({ where: { nama_role: 'Pasien' } });
    if (!pasienRole) {
      return res.status(500).json({ success: false, message: 'Role Pasien belum tersedia di database.' });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const payload = await sequelize.transaction(async (t) => {
      const createdUser = await User.create(
        {
          id_role: pasienRole.id_role,
          nama: nama.trim(),
          email: normalizedEmail,
          password_hash: passwordHash,
          nomor_telepon: nomorTelepon ? String(nomorTelepon).trim() : null,
          status_akun: 'Aktif',
        },
        { transaction: t }
      );
      await Patient.create({ id_user: createdUser.id_user }, { transaction: t });

      const user = await findFullUserById(createdUser.id_user, t);
      const accessToken = createAccessToken(user);
      const refreshToken = createRefreshToken(user);
      const decoded = jwt.decode(refreshToken);

      await RefreshToken.create(
        {
          id_user: user.id_user,
          token_hash: hashToken(refreshToken),
          expires_at: new Date(decoded.exp * 1000),
        },
        { transaction: t }
      );
      return { accessToken, refreshToken, user: mapUserDto(user) };
    });

    res.status(201).json({
      success: true,
      message: 'Registrasi pasien berhasil.',
      data: payload,
    });
  } catch (e) {
    next(e);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const normalizedEmail = String(email).trim().toLowerCase();

    const user = await User.findOne({
      where: { email: normalizedEmail },
      include: [
        { model: Role, as: 'role', attributes: ['id_role', 'nama_role'] },
        { model: Patient, as: 'patient' },
        { model: Doctor, as: 'doctor', attributes: ['id_doctor'] },
      ],
    });

    if (!user || user.status_akun !== 'Aktif') {
      return res.status(401).json({ success: false, message: 'Email atau password tidak sesuai.' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Email atau password tidak sesuai.' });
    }

    const accessToken = createAccessToken(user);
    const refreshToken = createRefreshToken(user);
    const decoded = jwt.decode(refreshToken);

    await RefreshToken.create({
      id_user: user.id_user,
      token_hash: hashToken(refreshToken),
      expires_at: new Date(decoded.exp * 1000),
    });

    res.json({
      success: true,
      message: 'Login berhasil.',
      data: { accessToken, refreshToken, user: mapUserDto(user) },
    });
  } catch (e) {
    next(e);
  }
}

export async function refresh(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ success: false, message: 'Refresh token wajib diisi.' });
    }

    const payload = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET, {
      issuer: 'healthcare-mobile',
    });
    if (payload.type !== 'refresh') {
      return res.status(401).json({ success: false, message: 'Refresh token tidak valid.' });
    }

    const tokenHash = hashToken(refreshToken);
    const tokenRow = await RefreshToken.findOne({
      where: {
        token_hash: tokenHash,
        revoked_at: { [Op.is]: null },
        expires_at: { [Op.gt]: new Date() },
      },
      include: [
        {
          model: User,
          as: 'user',
          include: [
            { model: Role, as: 'role', attributes: ['id_role', 'nama_role'] },
            { model: Patient, as: 'patient' },
            { model: Doctor, as: 'doctor', attributes: ['id_doctor'] },
          ],
        },
      ],
    });

    if (!tokenRow || !tokenRow.user || tokenRow.user.status_akun !== 'Aktif') {
      return res.status(401).json({ success: false, message: 'Sesi tidak aktif.' });
    }

    const user = tokenRow.user;
    const rotated = await sequelize.transaction(async (t) => {
      await tokenRow.update({ revoked_at: new Date() }, { transaction: t });
      const newRefresh = createRefreshToken(user);
      const decoded = jwt.decode(newRefresh);
      await RefreshToken.create(
        {
          id_user: user.id_user,
          token_hash: hashToken(newRefresh),
          expires_at: new Date(decoded.exp * 1000),
        },
        { transaction: t }
      );
      return {
        accessToken: createAccessToken(user),
        refreshToken: newRefresh,
        user: mapUserDto(user),
      };
    });

    res.json({
      success: true,
      message: 'Token diperbarui.',
      data: rotated,
    });
  } catch (e) {
    if (e.name === 'JsonWebTokenError' || e.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Refresh token tidak valid atau kedaluwarsa.',
      });
    }
    next(e);
  }
}

export async function logout(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      await RefreshToken.update(
        { revoked_at: new Date() },
        {
          where: {
            token_hash: hashToken(refreshToken),
            id_user: req.user.id_user,
            revoked_at: { [Op.is]: null },
          },
        }
      );
    }
    res.json({ success: true, message: 'Logout berhasil.', data: null });
  } catch (e) {
    next(e);
  }
}
