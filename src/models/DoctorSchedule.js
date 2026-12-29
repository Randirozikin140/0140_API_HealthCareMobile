import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const DoctorSchedule = sequelize.define(
  'doctor_schedules',
  {
    id_schedule: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },
    id_doctor: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    hari: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      validate: { min: 1, max: 7 },
    },
    jam_mulai: {
      type: DataTypes.TIME,
      allowNull: false,
    },
    jam_selesai: {
      type: DataTypes.TIME,
      allowNull: false,
    },
    durasi_slot_menit: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      validate: { min: 5 },
    },
    status_aktif: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: 'doctor_schedules',
    timestamps: false,
  }
);

export default DoctorSchedule;
