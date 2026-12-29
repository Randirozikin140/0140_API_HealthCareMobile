import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const Doctor = sequelize.define(
  'doctors',
  {
    id_doctor: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },
    id_user: {
      type: DataTypes.BIGINT,
      allowNull: false,
      unique: true,
    },
    id_polyclinic: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    id_specialization: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    nomor_lisensi: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    bio: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    pengalaman_tahun: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      defaultValue: 5,
    },
    status_aktif: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: 'doctors',
    timestamps: false,
  }
);

export default Doctor;
