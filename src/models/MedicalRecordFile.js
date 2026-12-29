import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const MedicalRecordFile = sequelize.define(
  'medical_record_files',
  {
    id_file: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },
    id_record: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    nama_file: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    storage_path: {
      type: DataTypes.STRING(500),
      allowNull: false,
    },
    storage_provider: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'local',
      validate: { isIn: [['local', 'supabase']] },
    },
    mime_type: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    ukuran_bytes: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    uploaded_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: 'medical_record_files',
    timestamps: false,
  }
);

export default MedicalRecordFile;
