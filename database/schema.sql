CREATE DATABASE IF NOT EXISTS healthcare_mobile
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE healthcare_mobile;

CREATE TABLE roles (
  id_role TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nama_role VARCHAR(30) NOT NULL,
  CONSTRAINT uq_roles_nama UNIQUE (nama_role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE users (
  id_user BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_role TINYINT UNSIGNED NOT NULL,
  nama VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  nomor_telepon VARCHAR(25) NULL,
  status_akun ENUM('Aktif','Nonaktif','Diblokir') NOT NULL DEFAULT 'Aktif',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT fk_users_role FOREIGN KEY (id_role) REFERENCES roles(id_role)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_users_role_status (id_role, status_akun)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE patients (
  id_patient BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_user BIGINT UNSIGNED NOT NULL,
  tanggal_lahir DATE NULL,
  alamat TEXT NULL,
  golongan_darah VARCHAR(5) NULL,
  CONSTRAINT uq_patients_user UNIQUE (id_user),
  CONSTRAINT fk_patients_user FOREIGN KEY (id_user) REFERENCES users(id_user)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE polyclinics (
  id_polyclinic INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  deskripsi TEXT NULL,
  status_aktif BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_polyclinics_nama UNIQUE (nama)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE specializations (
  id_specialization INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  deskripsi TEXT NULL,
  CONSTRAINT uq_specializations_nama UNIQUE (nama)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE doctors (
  id_doctor BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_user BIGINT UNSIGNED NOT NULL,
  id_polyclinic INT UNSIGNED NOT NULL,
  id_specialization INT UNSIGNED NOT NULL,
  nomor_lisensi VARCHAR(50) NOT NULL,
  bio TEXT NULL,
  pengalaman_tahun TINYINT UNSIGNED NOT NULL DEFAULT 5,
  status_aktif BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_doctors_user UNIQUE (id_user),
  CONSTRAINT uq_doctors_lisensi UNIQUE (nomor_lisensi),
  CONSTRAINT fk_doctors_user FOREIGN KEY (id_user) REFERENCES users(id_user)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_doctors_polyclinic FOREIGN KEY (id_polyclinic) REFERENCES polyclinics(id_polyclinic)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_doctors_specialization FOREIGN KEY (id_specialization) REFERENCES specializations(id_specialization)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_doctors_active (status_aktif, id_polyclinic, id_specialization)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE doctor_schedules (
  id_schedule BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_doctor BIGINT UNSIGNED NOT NULL,
  hari TINYINT UNSIGNED NOT NULL COMMENT '1=Senin ... 7=Minggu',
  jam_mulai TIME NOT NULL,
  jam_selesai TIME NOT NULL,
  durasi_slot_menit SMALLINT UNSIGNED NOT NULL,
  status_aktif BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_schedules_doctor FOREIGN KEY (id_doctor) REFERENCES doctors(id_doctor)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_schedule_day CHECK (hari BETWEEN 1 AND 7),
  CONSTRAINT chk_schedule_time CHECK (jam_mulai < jam_selesai),
  CONSTRAINT chk_schedule_duration CHECK (durasi_slot_menit > 0),
  INDEX idx_schedule_doctor_day (id_doctor, hari, status_aktif)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE appointments (
  id_appointment BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_patient BIGINT UNSIGNED NOT NULL,
  id_doctor BIGINT UNSIGNED NOT NULL,
  tanggal DATE NOT NULL,
  jam_mulai TIME NOT NULL,
  jam_selesai TIME NOT NULL,
  keluhan TEXT NOT NULL,
  status ENUM('Menunggu','Dikonfirmasi','Selesai','Dibatalkan') NOT NULL DEFAULT 'Menunggu',
  alasan_batal TEXT NULL,
  active_slot_key VARCHAR(100)
    GENERATED ALWAYS AS (
      CASE WHEN status <> 'Dibatalkan'
        THEN CONCAT(id_doctor, '|', tanggal, '|', jam_mulai)
        ELSE NULL
      END
    ) STORED,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_appointments_active_slot UNIQUE (active_slot_key),
  CONSTRAINT fk_appointments_patient FOREIGN KEY (id_patient) REFERENCES patients(id_patient)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_appointments_doctor FOREIGN KEY (id_doctor) REFERENCES doctors(id_doctor)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_appointment_time CHECK (jam_mulai < jam_selesai),
  INDEX idx_appointments_patient_date (id_patient, tanggal),
  INDEX idx_appointments_doctor_date (id_doctor, tanggal),
  INDEX idx_appointments_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE medical_records (
  id_record BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_appointment BIGINT UNSIGNED NOT NULL,
  tanggal_pemeriksaan DATETIME NOT NULL,
  diagnosis TEXT NOT NULL,
  tindakan TEXT NULL,
  resep TEXT NULL,
  catatan TEXT NULL,
  akses_pasien BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_medical_records_appointment UNIQUE (id_appointment),
  CONSTRAINT fk_records_appointment FOREIGN KEY (id_appointment) REFERENCES appointments(id_appointment)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_records_exam_date (tanggal_pemeriksaan)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE medical_record_files (
  id_file BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_record BIGINT UNSIGNED NOT NULL,
  nama_file VARCHAR(255) NOT NULL,
  storage_path VARCHAR(500) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  ukuran_bytes BIGINT UNSIGNED NOT NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_record_files_record FOREIGN KEY (id_record) REFERENCES medical_records(id_record)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_record_files_record (id_record)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tambahan teknis untuk rotasi/pencabutan refresh token; tidak menggantikan 10 tabel inti SRS.
CREATE TABLE refresh_tokens (
  id_refresh BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_user BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_refresh_hash UNIQUE (token_hash),
  CONSTRAINT fk_refresh_user FOREIGN KEY (id_user) REFERENCES users(id_user)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_refresh_user_active (id_user, revoked_at, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO roles (nama_role) VALUES ('Pasien'), ('Dokter'), ('Admin')
ON DUPLICATE KEY UPDATE nama_role = VALUES(nama_role);
