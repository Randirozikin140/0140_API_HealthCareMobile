export function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
  });
}

export function errorHandler(err, req, res, next) {
  console.error(err);

  if (err.statusCode) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
  }

  // PostgreSQL / Sequelize unique constraint violation (23505)
  if (err.name === 'SequelizeUniqueConstraintError' || err.parent?.code === '23505') {
    return res.status(409).json({
      success: false,
      code: 'CONFLICT',
      message: 'Data duplikat atau slot sudah dipesan.',
    });
  }

  // Sequelize validation error
  if (err.name === 'SequelizeValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validasi data gagal.',
      errors: err.errors?.map((e) => ({ field: e.path, message: e.message })) || [],
    });
  }

  // Foreign key violation (23503)
  if (err.name === 'SequelizeForeignKeyConstraintError' || err.parent?.code === '23503') {
    return res.status(409).json({
      success: false,
      message: 'Data tidak dapat diubah/dihapus karena masih berelasi dengan data lain.',
    });
  }

  // Check constraint violation (23514) / invalid input syntax (22P02)
  if (err.parent?.code === '23514' || err.parent?.code === '22P02') {
    return res.status(400).json({
      success: false,
      message: 'Format atau nilai input tidak sesuai ketentuan database.',
    });
  }

  res.status(500).json({
    success: false,
    message: 'Terjadi kesalahan pada server.',
  });
}
