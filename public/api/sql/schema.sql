-- TT & TN Management System — MySQL / MariaDB Schema (14 InnoDB tables)
-- Charset: utf8mb4_unicode_ci

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `giang_viens` (
  `id` VARCHAR(64) NOT NULL,
  `ma_gv` VARCHAR(32) NOT NULL,
  `hoc_vi` VARCHAR(64) NOT NULL DEFAULT '',
  `ho_ten` VARCHAR(191) NOT NULL,
  `chuc_vu` VARCHAR(191) NOT NULL DEFAULT '',
  `don_vi` VARCHAR(191) NOT NULL DEFAULT '',
  `email` VARCHAR(191) NOT NULL,
  `sdt` VARCHAR(64) NULL,
  `han_muc_sv` INT NOT NULL DEFAULT 10,
  `co_the_lam_truong_tb` TINYINT(1) NOT NULL DEFAULT 0,
  `co_the_lam_thu_ky` TINYINT(1) NOT NULL DEFAULT 0,
  `dang_hoat_dong` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_giang_viens_ma_gv` (`ma_gv`),
  UNIQUE KEY `uq_giang_viens_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(64) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('admin','lecturer') NOT NULL DEFAULT 'lecturer',
  `giang_vien_id` VARCHAR(64) NULL,
  `full_name` VARCHAR(191) NOT NULL,
  `must_change_password` TINYINT(1) NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `last_login_at` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  UNIQUE KEY `uq_users_gv_id` (`giang_vien_id`),
  CONSTRAINT `fk_users_giang_vien` FOREIGN KEY (`giang_vien_id`) REFERENCES `giang_viens` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sinh_viens` (
  `mssv` VARCHAR(32) NOT NULL,
  `ho_dem` VARCHAR(191) NOT NULL DEFAULT '',
  `ten` VARCHAR(100) NOT NULL,
  `lop` VARCHAR(64) NOT NULL DEFAULT '',
  `khoa_hoc` VARCHAR(32) NOT NULL DEFAULT '',
  `email` VARCHAR(191) NOT NULL DEFAULT '',
  `sdt` VARCHAR(64) NOT NULL DEFAULT '',
  `ghi_chu` TEXT NULL,
  PRIMARY KEY (`mssv`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `don_vi_thuc_taps` (
  `id` VARCHAR(64) NOT NULL,
  `ten_don_vi` VARCHAR(191) NOT NULL,
  `loai` VARCHAR(32) NOT NULL DEFAULT 'doanh_nghiep',
  `dia_chi` VARCHAR(255) NOT NULL DEFAULT '',
  `nguoi_huong_dan_ngoai` VARCHAR(191) NULL,
  `email_lien_he` VARCHAR(191) NULL,
  `chi_tieu_lab` INT NULL,
  `dang_hoat_dong` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `rubrics` (
  `id` VARCHAR(64) NOT NULL,
  `hoc_phan` VARCHAR(8) NOT NULL,
  `ap_dung_cho` VARCHAR(16) NOT NULL,
  `phien_ban` VARCHAR(32) NOT NULL,
  `ten_rubric` VARCHAR(191) NOT NULL,
  `tieu_chi_json` LONGTEXT NOT NULL,
  `dang_su_dung` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cai_dat` (
  `id` INT NOT NULL,
  `config_json` LONGTEXT NOT NULL,
  `version_seq` BIGINT NOT NULL DEFAULT 1,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dot_bao_caos` (
  `id` VARCHAR(64) NOT NULL,
  `hoc_phan` VARCHAR(8) NOT NULL,
  `loai_dot` VARCHAR(32) NOT NULL DEFAULT 'chinh_thuc',
  `ten_dot` VARCHAR(191) NOT NULL,
  `thang` INT NOT NULL,
  `nam` INT NOT NULL,
  `ma_mon` VARCHAR(32) NOT NULL,
  `trong_so_gvhd` INT NOT NULL DEFAULT 20,
  `trong_so_hd` INT NOT NULL DEFAULT 80,
  `rubric_gvhd_id` VARCHAR(64) NULL,
  `rubric_hd_id` VARCHAR(64) NULL,
  `truong_hoi_dong_id` VARCHAR(64) NULL,
  `link_drive_dot` TEXT NULL,
  `cau_hinh_phan_tu_dong_json` LONGTEXT NOT NULL,
  `so_qd_phan_cong` VARCHAR(128) NULL,
  `ngay_qd_phan_cong` VARCHAR(32) NULL,
  `so_qd_hoi_dong` VARCHAR(128) NULL,
  `ngay_qd_hoi_dong` VARCHAR(32) NULL,
  `so_qd_cong_nhan` VARCHAR(128) NULL,
  `ngay_qd_cong_nhan` VARCHAR(32) NULL,
  `so_to_trinh_dac_cach` VARCHAR(128) NULL,
  `ngay_to_trinh` VARCHAR(32) NULL,
  `snapshot_cai_dat_json` LONGTEXT NOT NULL,
  `trang_thai` VARCHAR(32) NOT NULL DEFAULT 'nhap',
  `locked_at` VARCHAR(64) NULL,
  `locked_by` VARCHAR(191) NULL,
  `ly_do_mo_khoa` TEXT NULL,
  `ghi_chu` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_dot_truong_hd` (`truong_hoi_dong_id`),
  CONSTRAINT `fk_dot_truong_hd` FOREIGN KEY (`truong_hoi_dong_id`) REFERENCES `giang_viens` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tieu_bans` (
  `id` VARCHAR(64) NOT NULL,
  `dot_id` VARCHAR(64) NOT NULL,
  `ten_tieu_ban` VARCHAR(191) NOT NULL,
  `ngay_bao_ve` VARCHAR(32) NULL,
  `gio_bat_dau` VARCHAR(16) NULL,
  `gio_ket_thuc` VARCHAR(16) NULL,
  `phong` VARCHAR(128) NULL,
  `thu_tu` INT NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_tb_dot` (`dot_id`),
  CONSTRAINT `fk_tb_dot` FOREIGN KEY (`dot_id`) REFERENCES `dot_bao_caos` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `thanh_vien_hds` (
  `id` VARCHAR(64) NOT NULL,
  `tieu_ban_id` VARCHAR(64) NOT NULL,
  `giang_vien_id` VARCHAR(64) NOT NULL,
  `vai_tro` VARCHAR(32) NOT NULL,
  `snapshot_hoc_vi` VARCHAR(64) NOT NULL DEFAULT '',
  `snapshot_ho_ten` VARCHAR(191) NOT NULL,
  `snapshot_chuc_vu` VARCHAR(191) NOT NULL DEFAULT '',
  `thu_tu` INT NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_tvhd_tb_gv` (`tieu_ban_id`, `giang_vien_id`),
  KEY `idx_tvhd_gv` (`giang_vien_id`),
  CONSTRAINT `fk_tvhd_tb` FOREIGN KEY (`tieu_ban_id`) REFERENCES `tieu_bans` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_tvhd_gv` FOREIGN KEY (`giang_vien_id`) REFERENCES `giang_viens` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `nhom_de_tais` (
  `id` VARCHAR(64) NOT NULL,
  `dot_id` VARCHAR(64) NOT NULL,
  `ma_nhom` VARCHAR(64) NOT NULL,
  `hinh_thuc` VARCHAR(16) NOT NULL DEFAULT 'ca_nhan',
  `ten_de_tai` TEXT NOT NULL,
  `gvhd_id` VARCHAR(64) NULL,
  `tieu_ban_id` VARCHAR(64) NULL,
  `thu_tu_bao_ve` INT NULL,
  `link_drive_thu_muc` TEXT NULL,
  `link_san_pham` TEXT NULL,
  `tu_khoa_json` LONGTEXT NOT NULL,
  `ghi_chu_doc_truoc` TEXT NULL,
  `da_doc_boi_hd` TINYINT(1) NULL,
  `ghi_chu` TEXT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_nhom_dot` (`dot_id`),
  KEY `idx_nhom_tb` (`tieu_ban_id`),
  KEY `idx_nhom_gvhd` (`gvhd_id`),
  CONSTRAINT `fk_nhom_dot` FOREIGN KEY (`dot_id`) REFERENCES `dot_bao_caos` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_nhom_gvhd` FOREIGN KEY (`gvhd_id`) REFERENCES `giang_viens` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_nhom_tb` FOREIGN KEY (`tieu_ban_id`) REFERENCES `tieu_bans` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `luot_bao_caos` (
  `id` VARCHAR(64) NOT NULL,
  `dot_id` VARCHAR(64) NOT NULL,
  `sinh_vien_mssv` VARCHAR(32) NOT NULL,
  `nhom_de_tai_id` VARCHAR(64) NOT NULL,
  `tieu_ban_id` VARCHAR(64) NULL,
  `lan_thu` INT NOT NULL DEFAULT 1,
  `gvhd_id` VARCHAR(64) NULL,
  `ten_de_tai` TEXT NOT NULL,
  `don_vi_thuc_tap_id` VARCHAR(64) NULL,
  `trang_thai_du_thi` VARCHAR(32) NOT NULL DEFAULT 'binh_thuong',
  `diem_gvhd` DECIMAL(4,2) NULL,
  `chi_tiet_rubric_gvhd_json` LONGTEXT NULL,
  `diem_hd_nhap_tay` DECIMAL(4,2) NULL,
  `dac_cach_loai` VARCHAR(191) NULL,
  `dac_cach_so_qd` VARCHAR(128) NULL,
  `dac_cach_diem_quy_doi` DECIMAL(4,2) NULL,
  `noi_dung_hoi_dap` LONGTEXT NULL,
  `ghi_chu` TEXT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_luot_dot_sv` (`dot_id`, `sinh_vien_mssv`),
  KEY `idx_luot_nhom` (`nhom_de_tai_id`),
  KEY `idx_luot_tb` (`tieu_ban_id`),
  CONSTRAINT `fk_luot_dot` FOREIGN KEY (`dot_id`) REFERENCES `dot_bao_caos` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_luot_sv` FOREIGN KEY (`sinh_vien_mssv`) REFERENCES `sinh_viens` (`mssv`) ON DELETE RESTRICT,
  CONSTRAINT `fk_luot_nhom` FOREIGN KEY (`nhom_de_tai_id`) REFERENCES `nhom_de_tais` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_luot_tb` FOREIGN KEY (`tieu_ban_id`) REFERENCES `tieu_bans` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_luot_gvhd` FOREIGN KEY (`gvhd_id`) REFERENCES `giang_viens` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_luot_dv` FOREIGN KEY (`don_vi_thuc_tap_id`) REFERENCES `don_vi_thuc_taps` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `diem_thanh_vien_hds` (
  `id` VARCHAR(64) NOT NULL,
  `luot_id` VARCHAR(64) NOT NULL,
  `thanh_vien_id` VARCHAR(64) NOT NULL,
  `diem` DECIMAL(4,2) NOT NULL,
  `chi_tiet_rubric_json` LONGTEXT NULL,
  `nhan_xet` TEXT NULL,
  `nguon_nhap` VARCHAR(32) NOT NULL DEFAULT 'thu_ky',
  `updated_at` VARCHAR(64) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_dtv_luot_tv` (`luot_id`, `thanh_vien_id`),
  CONSTRAINT `fk_dtv_luot` FOREIGN KEY (`luot_id`) REFERENCES `luot_bao_caos` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_dtv_tv` FOREIGN KEY (`thanh_vien_id`) REFERENCES `thanh_vien_hds` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `nhom_doc_truoc_tvs` (
  `id` VARCHAR(64) NOT NULL,
  `nhom_de_tai_id` VARCHAR(64) NOT NULL,
  `giang_vien_id` VARCHAR(64) NOT NULL,
  `da_doc` TINYINT(1) NOT NULL DEFAULT 0,
  `ghi_chu` TEXT NOT NULL,
  `updated_at` VARCHAR(64) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ndt_nhom_gv` (`nhom_de_tai_id`, `giang_vien_id`),
  CONSTRAINT `fk_ndt_nhom` FOREIGN KEY (`nhom_de_tai_id`) REFERENCES `nhom_de_tais` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ndt_gv` FOREIGN KEY (`giang_vien_id`) REFERENCES `giang_viens` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` VARCHAR(64) NOT NULL,
  `thoi_gian` VARCHAR(64) NOT NULL,
  `actor` VARCHAR(191) NOT NULL,
  `hanh_dong` VARCHAR(64) NOT NULL,
  `doi_tuong` VARCHAR(191) NOT NULL,
  `dot_id` VARCHAR(64) NULL,
  `chi_tiet` TEXT NOT NULL,
  `ly_do` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_time` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
