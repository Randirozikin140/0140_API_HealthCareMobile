export function notFound(req, res) {
  res.status(404).json({ success:false, message:'Endpoint tidak ditemukan.' });
}
export function errorHandler(err, req, res, next) {
  console.error(err);
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success:false, message:'Slot sudah dipesan atau data duplikat.' });
  res.status(500).json({ success:false, message:'Terjadi kesalahan pada server.' });
}
