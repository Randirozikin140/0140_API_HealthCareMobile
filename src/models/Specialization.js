import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const Specialization = sequelize.define(
  'specializations',
  {
    id_specialization: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    nama: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
    },
    deskripsi: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    status_aktif: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: 'specializations',
    timestamps: false,
  }
);

export default Specialization;
