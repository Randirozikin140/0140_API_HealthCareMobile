import sequelize from '../config/database.js';
import Role from './Role.js';
import User from './User.js';
import Patient from './Patient.js';
import Polyclinic from './Polyclinic.js';
import Specialization from './Specialization.js';
import Doctor from './Doctor.js';
import DoctorSchedule from './DoctorSchedule.js';
import Appointment from './Appointment.js';
import MedicalRecord from './MedicalRecord.js';
import MedicalRecordFile from './MedicalRecordFile.js';
import RefreshToken from './RefreshToken.js';

// Relasi One-to-Many: Role -> User
Role.hasMany(User, { foreignKey: 'id_role', as: 'users' });
User.belongsTo(Role, { foreignKey: 'id_role', as: 'role' });

// Relasi One-to-One: User -> Patient & User -> Doctor
User.hasOne(Patient, { foreignKey: 'id_user', as: 'patient' });
Patient.belongsTo(User, { foreignKey: 'id_user', as: 'user' });

User.hasOne(Doctor, { foreignKey: 'id_user', as: 'doctor' });
Doctor.belongsTo(User, { foreignKey: 'id_user', as: 'user' });

// Relasi One-to-Many: Polyclinic -> Doctor & Specialization -> Doctor
Polyclinic.hasMany(Doctor, { foreignKey: 'id_polyclinic', as: 'doctors' });
Doctor.belongsTo(Polyclinic, { foreignKey: 'id_polyclinic', as: 'polyclinic' });

Specialization.hasMany(Doctor, { foreignKey: 'id_specialization', as: 'doctors' });
Doctor.belongsTo(Specialization, { foreignKey: 'id_specialization', as: 'specialization' });

// Relasi One-to-Many: Doctor -> DoctorSchedule
Doctor.hasMany(DoctorSchedule, { foreignKey: 'id_doctor', as: 'schedules' });
DoctorSchedule.belongsTo(Doctor, { foreignKey: 'id_doctor', as: 'doctor' });

// Relasi One-to-Many: Patient -> Appointment & Doctor -> Appointment
Patient.hasMany(Appointment, { foreignKey: 'id_patient', as: 'appointments' });
Appointment.belongsTo(Patient, { foreignKey: 'id_patient', as: 'patient' });

Doctor.hasMany(Appointment, { foreignKey: 'id_doctor', as: 'appointments' });
Appointment.belongsTo(Doctor, { foreignKey: 'id_doctor', as: 'doctor' });

// Relasi One-to-One: Appointment -> MedicalRecord
Appointment.hasOne(MedicalRecord, { foreignKey: 'id_appointment', as: 'medicalRecord' });
MedicalRecord.belongsTo(Appointment, { foreignKey: 'id_appointment', as: 'appointment' });

// Relasi One-to-Many: MedicalRecord -> MedicalRecordFile
MedicalRecord.hasMany(MedicalRecordFile, { foreignKey: 'id_record', as: 'files' });
MedicalRecordFile.belongsTo(MedicalRecord, { foreignKey: 'id_record', as: 'medicalRecord' });

// Relasi One-to-Many: User -> RefreshToken
User.hasMany(RefreshToken, { foreignKey: 'id_user', as: 'refreshTokens' });
RefreshToken.belongsTo(User, { foreignKey: 'id_user', as: 'user' });

export {
  sequelize,
  Role,
  User,
  Patient,
  Polyclinic,
  Specialization,
  Doctor,
  DoctorSchedule,
  Appointment,
  MedicalRecord,
  MedicalRecordFile,
  RefreshToken,
};
