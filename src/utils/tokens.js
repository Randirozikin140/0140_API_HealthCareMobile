import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';

export function createAccessToken(user) {
  const roleName = user.role?.nama_role || user.nama_role || user.role;
  return jwt.sign(
    { sub: String(user.id_user), role: roleName },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_TTL || '15m', issuer: 'healthcare-mobile' }
  );
}

export function createRefreshToken(user) {
  return jwt.sign(
    { sub: String(user.id_user), type: 'refresh', jti: crypto.randomUUID() },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: `${Number(process.env.REFRESH_TOKEN_DAYS || 30)}d`, issuer: 'healthcare-mobile' }
  );
}

export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
