import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const sslConfig =
  process.env.DB_SSL === 'true'
    ? {
        minVersion: 'TLSv1.2',
        rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
      }
    : undefined;

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: sslConfig,
  waitForConnections: true,
  connectionLimit: process.env.VERCEL ? 5 : 10,
  queueLimit: 0,
  timezone: '+00:00',
  dateStrings: true,
});

export default pool;
