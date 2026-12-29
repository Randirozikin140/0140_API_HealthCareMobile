import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const Appointment = sequelize.define(
  'appointments',
  {
    id_appointment: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },
    id_patient: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    id_doctor: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    tanggal: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    jam_mulai: {
      type: DataTypes.TIME,
      allowNull: false,
    },
    jam_selesai: {
      type: DataTypes.TIME,
      allowNull: false,
    },
    keluhan: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'Menunggu',
      validate: { isIn: [['Menunggu', 'Dikonfirmasi', 'Selesai', 'Dibatalkan']] },
    },
    alasan_batal: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: 'appointments',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);

export default Appointment;
