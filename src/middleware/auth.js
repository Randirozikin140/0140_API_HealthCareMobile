import jwt from 'jsonwebtoken';

export function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ success:false, message:'Token tidak ditemukan.' });
  try {
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET, { issuer:'healthcare-mobile' });
    req.user = { id_user: Number(payload.sub), role: payload.role };
    next();
  } catch {
    return res.status(401).json({ success:false, message:'Access token tidak valid atau kedaluwarsa.' });
  }
}
