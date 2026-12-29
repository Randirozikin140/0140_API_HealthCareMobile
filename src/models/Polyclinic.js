import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const Polyclinic = sequelize.define(
  'polyclinics',
  {
    id_polyclinic: {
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
    tableName: 'polyclinics',
    timestamps: false,
  }
);

export default Polyclinic;
