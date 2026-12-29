import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const Patient = sequelize.define(
  'patients',
  {
    id_patient: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },
    id_user: {
      type: DataTypes.BIGINT,
      allowNull: false,
      unique: true,
    },
    tanggal_lahir: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    alamat: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    golongan_darah: {
      type: DataTypes.STRING(5),
      allowNull: true,
    },
  },
  {
    tableName: 'patients',
    timestamps: false,
  }
);

export default Patient;
