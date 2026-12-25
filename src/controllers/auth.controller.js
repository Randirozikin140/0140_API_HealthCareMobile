import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import { createAccessToken, createRefreshToken, hashToken } from '../utils/tokens.js';

function mapUserDto(u) {
  return {
    id: u.id_user,
    nama: u.nama,
    email: u.email,
    nomorTelepon: u.nomor_telepon || null,
    role: u.nama_role,
    idPatient: u.id_patient || null,
    idDoctor: u.id_doctor || null,
    tanggalLahir: u.tanggal_lahir || null,
    alamat: u.alamat || null,
    golonganDarah: u.golongan_darah || null,
  };
}

async function fetchUserById(conn, idUser) {
  const [rows] = await conn.execute(
    `SELECT u.id_user, u.nama, u.email, u.nomor_telepon, u.status_akun, r.nama_role,
            p.id_patient, p.tanggal_lahir, p.alamat, p.golongan_darah,
            d.id_doctor
     FROM users u
     JOIN roles r ON r.id_role = u.id_role
     LEFT JOIN patients p ON p.id_user = u.id_user
     LEFT JOIN doctors d ON d.id_user = u.id_user
     WHERE u.id_user = ? LIMIT 1`,
    [idUser]
  );
  return rows[0] || null;
}

export async function register(req, res, next) {
  const { nama, email, password } = req.body;
  const nomorTelepon = req.body.nomorTelepon ?? req.body.nomor_telepon ?? null;
  const normalizedEmail = email.toLowerCase();
  const conn = await pool.getConnection();
  try {
    const [exists] = await conn.execute('SELECT id_user FROM users WHERE email = ?', [normalizedEmail]);
    if (exists.length) {
      return res.status(409).json({ success: false, message: 'Email sudah digunakan.' });
    }
    const hash = await argon2.hash(password, { type: argon2.argon2id });
    await conn.beginTransaction();
    const [result] = await conn.execute(
      `INSERT INTO users (id_role, nama, email, password_hash, nomor_telepon)
       SELECT id_role, ?, ?, ?, ? FROM roles WHERE nama_role = 'Pasien'`,
      [nama.trim(), normalizedEmail, hash, nomorTelepon ? String(nomorTelepon).trim() : null]
    );
    await conn.execute('INSERT INTO patients (id_user) VALUES (?)', [result.insertId]);
    const user = await fetchUserById(conn, result.insertId);
    const accessToken = createAccessToken(user);
    const refreshToken = createRefreshToken(user);
    const decoded = jwt.decode(refreshToken);
    await conn.execute(
      'INSERT INTO refresh_tokens (id_user, token_hash, expires_at) VALUES (?, ?, FROM_UNIXTIME(?))',
      [user.id_user, hashToken(refreshToken), decoded.exp]
    );
    await conn.commit();
    res.status(201).json({
      success: true,
      message: 'Registrasi pasien berhasil.',
      data: { accessToken, refreshToken, user: mapUserDto(user) },
    });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const [rows] = await pool.execute(
      `SELECT u.id_user, u.nama, u.email, u.nomor_telepon, u.password_hash, u.status_akun, r.nama_role,
              p.id_patient, p.tanggal_lahir, p.alamat, p.golongan_darah,
              d.id_doctor
       FROM users u
       JOIN roles r ON r.id_role = u.id_role
       LEFT JOIN patients p ON p.id_user = u.id_user
       LEFT JOIN doctors d ON d.id_user = u.id_user
       WHERE u.email = ? LIMIT 1`,
      [email.toLowerCase()]
    );
    const user = rows[0];
    if (!user || user.status_akun !== 'Aktif' || !(await argon2.verify(user.password_hash, password))) {
      return res.status(401).json({ success: false, message: 'Email atau password tidak sesuai.' });
    }
    const accessToken = createAccessToken(user);
    const refreshToken = createRefreshToken(user);
    const decoded = jwt.decode(refreshToken);
    await pool.execute(
      'INSERT INTO refresh_tokens (id_user, token_hash, expires_at) VALUES (?, ?, FROM_UNIXTIME(?))',
      [user.id_user, hashToken(refreshToken), decoded.exp]
    );
    res.json({
      success: true,
      message: 'Login berhasil.',
      data: { accessToken, refreshToken, user: mapUserDto(user) },
    });
  } catch (e) { next(e); }
}

export async function refresh(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ success: false, message: 'Refresh token wajib diisi.' });
    const payload = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET, { issuer: 'healthcare-mobile' });
    if (payload.type !== 'refresh') return res.status(401).json({ success: false, message: 'Refresh token tidak valid.' });
    const tokenHash = hashToken(refreshToken);
    const [rows] = await pool.execute(
      `SELECT rt.id_refresh, u.id_user, u.nama, u.email, u.nomor_telepon, u.status_akun, r.nama_role,
              p.id_patient, p.tanggal_lahir, p.alamat, p.golongan_darah, d.id_doctor
       FROM refresh_tokens rt
       JOIN users u ON u.id_user = rt.id_user
       JOIN roles r ON r.id_role = u.id_role
       LEFT JOIN patients p ON p.id_user = u.id_user
       LEFT JOIN doctors d ON d.id_user = u.id_user
       WHERE rt.token_hash = ? AND rt.revoked_at IS NULL AND rt.expires_at > UTC_TIMESTAMP()`,
      [tokenHash]
    );
    const user = rows[0];
    if (!user || user.status_akun !== 'Aktif') return res.status(401).json({ success: false, message: 'Sesi tidak aktif.' });
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute('UPDATE refresh_tokens SET revoked_at = UTC_TIMESTAMP() WHERE id_refresh = ?', [user.id_refresh]);
      const newRefresh = createRefreshToken(user);
      const decoded = jwt.decode(newRefresh);
      await conn.execute(
        'INSERT INTO refresh_tokens (id_user, token_hash, expires_at) VALUES (?, ?, FROM_UNIXTIME(?))',
        [user.id_user, hashToken(newRefresh), decoded.exp]
      );
      await conn.commit();
      res.json({
        success: true,
        message: 'Token diperbarui.',
        data: { accessToken: createAccessToken(user), refreshToken: newRefresh, user: mapUserDto(user) },
      });
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  } catch (e) {
    if (e.name === 'JsonWebTokenError' || e.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Refresh token tidak valid atau kedaluwarsa.' });
    }
    next(e);
  }
}

export async function logout(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      await pool.execute(
        'UPDATE refresh_tokens SET revoked_at = UTC_TIMESTAMP() WHERE token_hash = ? AND id_user = ? AND revoked_at IS NULL',
        [hashToken(refreshToken), req.user.id_user]
      );
    }
    res.json({ success: true, message: 'Logout berhasil.', data: null });
  } catch (e) { next(e); }
}
