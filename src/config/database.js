import { Sequelize } from 'sequelize';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const useSsl = process.env.DB_SSL === 'true' || Boolean(process.env.DATABASE_URL?.includes('supabase'));
const rejectUnauthorized = process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true';

const poolConfig = {
  max: process.env.VERCEL ? 3 : 10,
  min: 0,
  acquire: 30000,
  idle: 10000,
};

const commonOptions = {
  dialect: 'postgres',
  dialectModule: pg, // Wajib di Vercel bundler agar driver `pg` ikut terbundel
  logging: process.env.DB_LOGGING === 'true' ? console.log : false,
  pool: poolConfig,
  dialectOptions: useSsl
    ? {
        ssl: {
          require: true,
          rejectUnauthorized,
        },
      }
    : {},
  define: {
    freezeTableName: true,
    underscored: true,
  },
};

export const sequelize = process.env.DATABASE_URL
  ? new Sequelize(process.env.DATABASE_URL, commonOptions)
  : new Sequelize(
      process.env.DB_NAME || 'postgres',
      process.env.DB_USER || 'postgres',
      process.env.DB_PASSWORD || '',
      {
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT || 5432),
        ...commonOptions,
      }
    );

export async function testDatabaseConnection() {
  await sequelize.authenticate();
}

export default sequelize;
