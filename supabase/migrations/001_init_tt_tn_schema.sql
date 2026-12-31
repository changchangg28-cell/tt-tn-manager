-- =============================================================================
-- He thong Quan ly Thuc tap va Tot nghiep (TT & TN)
-- Migration: 001_init_tt_tn_schema.sql (v1.2)
-- Target: Supabase Cloud (PostgreSQL 15+) / Supabase Docker Self-hosted
-- Locked Rules:
--   A1: Fixed 2-component grading for BOTH TT and TN (GVHD + Hoi dong). No GVPB score.
--   A2: Exact AVG of council member scores (no intermediate rounding);
--       final score = ROUND(gvhd * w1/100 + hd * w2/100, 1) [half away from zero];
--       configurable component fail threshold (bat_diem_liet_thanh_phan).
--   A3: Configurable dac_cach_hien_trong_qd_hd & kiem_tra_tien_quyet_tt_truoc_tn.
--   v1.1: Added nhom_de_tai (ca_nhan/nhom + Google Drive folder + pre-defense notes),
--         council roles truong_tieu_ban / thu_ky / thanh_vien (+ optional phan_bien),
--         lecturer auto-assign eligibility flags, v_ho_so_doc_truoc_tieu_ban view.
--   v1.2: 2-layer RBAC (dot_bao_cao.truong_hoi_dong_id + cai_dat.phan_quyen_json),
--         per-member pre-defense read/note table nhom_doc_truoc_tv (17 tables),
--         RLS updated for batch chair & per-member pre-defense note isolation.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. EXTENSIONS
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS vector;

-- -----------------------------------------------------------------------------
-- 2. ENUM TYPES
-- -----------------------------------------------------------------------------
CREATE TYPE public.app_role AS ENUM ('admin', 'editor', 'lecturer', 'student');
CREATE TYPE public.hoc_phan_type AS ENUM ('TT', 'TN');
CREATE TYPE public.loai_dot_type AS ENUM ('chinh_thuc', 'lan_2', 'bo_sung');
CREATE TYPE public.trang_thai_dot_type AS ENUM ('nhap', 'dang_thuc_hien', 'hoan_tat', 'da_khoa');
CREATE TYPE public.vai_tro_hd_type AS ENUM ('truong_tieu_ban', 'thu_ky', 'thanh_vien', 'phan_bien');
CREATE TYPE public.hinh_thuc_de_tai_type AS ENUM ('ca_nhan', 'nhom');
CREATE TYPE public.trang_thai_du_thi_type AS ENUM ('binh_thuong', 'vang', 'hoan_rut', 'dac_cach');
CREATE TYPE public.ket_qua_type AS ENUM ('chua_co', 'dat', 'khong_dat');
CREATE TYPE public.loai_don_vi_tt_type AS ENUM ('lab_khoa', 'doanh_nghiep');
CREATE TYPE public.rubric_target_type AS ENUM ('gvhd', 'hoi_dong');
CREATE TYPE public.nguon_nhap_diem_type AS ENUM ('thu_ky', 'qr_mobile', 'rubric_web');
CREATE TYPE public.che_do_dac_cach_qd_type AS ENUM ('chung_co_ghi_chu', 'tach_muc_rieng', 'chi_qd_cong_nhan');
CREATE TYPE public.che_do_tien_quyet_type AS ENUM ('canh_bao', 'chan_cung', 'khong_kiem_tra');
CREATE TYPE public.loai_mau_doc_type AS ENUM (
    'qd_phan_cong',
    'qd_hoi_dong',
    'qd_cong_nhan',
    'bien_ban',
    'phieu_cham',
    'giay_gioi_thieu'
);
CREATE TYPE public.trang_thai_dk_type AS ENUM ('cho_duyet', 'da_duyet', 'tu_choi');

-- -----------------------------------------------------------------------------
-- 3. CORE TABLES (17 tables)
-- -----------------------------------------------------------------------------

-- 3.1. Danh muc Sinh vien (1 ho so duy nhat qua tat ca khoa va dot)
CREATE TABLE public.sinh_vien (
    mssv TEXT PRIMARY KEY,
    ho_dem TEXT NOT NULL,
    ten TEXT NOT NULL,
    lop TEXT NOT NULL,
    khoa_hoc TEXT NOT NULL,
    email TEXT UNIQUE,
    sdt TEXT,
    ghi_chu TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3.2. Danh muc Giang vien (kem co du dieu kien phan tu dong)
CREATE TABLE public.giang_vien (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ma_gv TEXT NOT NULL UNIQUE,
    hoc_vi TEXT NOT NULL DEFAULT '',
    ho_ten TEXT NOT NULL,
    chuc_vu TEXT NOT NULL DEFAULT '',
    don_vi TEXT NOT NULL DEFAULT '',
    email TEXT UNIQUE,
    sdt TEXT,
    han_muc_sv INTEGER NOT NULL DEFAULT 15 CHECK (han_muc_sv >= 0),
    co_the_lam_truong_tb BOOLEAN NOT NULL DEFAULT false,
    co_the_lam_thu_ky BOOLEAN NOT NULL DEFAULT true,
    dang_hoat_dong BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3.3. Profiles (lien ket Supabase Auth auth.users)
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT,
    role public.app_role NOT NULL DEFAULT 'student',
    giang_vien_id UUID REFERENCES public.giang_vien(id) ON DELETE SET NULL,
    sinh_vien_mssv TEXT REFERENCES public.sinh_vien(mssv) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_profile_link_unique CHECK (
        NOT (giang_vien_id IS NOT NULL AND sinh_vien_mssv IS NOT NULL)
    )
);

-- 3.4. Cai dat he thong (Singleton id = 1)
CREATE TABLE public.cai_dat (
    id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    -- Trong so mac dinh rieng cho TT va TN (tong = 100)
    tt_trong_so_gvhd NUMERIC(5,2) NOT NULL DEFAULT 20.00 CHECK (tt_trong_so_gvhd >= 0 AND tt_trong_so_gvhd <= 100),
    tt_trong_so_hd NUMERIC(5,2) NOT NULL DEFAULT 80.00 CHECK (tt_trong_so_hd >= 0 AND tt_trong_so_hd <= 100),
    tn_trong_so_gvhd NUMERIC(5,2) NOT NULL DEFAULT 20.00 CHECK (tn_trong_so_gvhd >= 0 AND tn_trong_so_gvhd <= 100),
    tn_trong_so_hd NUMERIC(5,2) NOT NULL DEFAULT 80.00 CHECK (tn_trong_so_hd >= 0 AND tn_trong_so_hd <= 100),
    -- Ma mon mac dinh
    ma_mon_tt TEXT NOT NULL DEFAULT 'TT_CNTT',
    ma_mon_tn TEXT NOT NULL DEFAULT 'TN_CNTT',
    -- Nguong diem va diem liet thanh phan (A2)
    diem_dat NUMERIC(4,2) NOT NULL DEFAULT 5.00 CHECK (diem_dat >= 0 AND diem_dat <= 10),
    bat_diem_liet_thanh_phan BOOLEAN NOT NULL DEFAULT false,
    nguong_diem_liet_gvhd NUMERIC(4,2) NOT NULL DEFAULT 5.00 CHECK (nguong_diem_liet_gvhd >= 0 AND nguong_diem_liet_gvhd <= 10),
    nguong_diem_liet_hd NUMERIC(4,2) NOT NULL DEFAULT 5.00 CHECK (nguong_diem_liet_hd >= 0 AND nguong_diem_liet_hd <= 10),
    nguong_canh_bao_lech_hd NUMERIC(4,2) NOT NULL DEFAULT 2.00 CHECK (nguong_canh_bao_lech_hd >= 0 AND nguong_canh_bao_lech_hd <= 10),
    -- Cau hinh dac cach & tien quyet (A3)
    dac_cach_hien_trong_qd_hd public.che_do_dac_cach_qd_type NOT NULL DEFAULT 'chung_co_ghi_chu',
    kiem_tra_tien_quyet_tt_truoc_tn public.che_do_tien_quyet_type NOT NULL DEFAULT 'canh_bao',
    -- Thong tin the thuc QD & dinh muc thu lao
    the_thuc_qd_json JSONB NOT NULL DEFAULT '{
        "co_quan_chu_quan": "",
        "ten_truong": "",
        "ten_khoa": "",
        "dia_danh": "TP. Ho Chi Minh",
        "chuc_vu_nguoi_ky": "HIEU TRUONG",
        "ho_ten_nguoi_ky": "",
        "can_cu_mac_dinh": []
    }'::jsonb,
    dinh_muc_thu_lao_json JSONB NOT NULL DEFAULT '{
        "huong_dan_tt": 0,
        "huong_dan_tn": 0,
        "truong_tieu_ban": 0,
        "thu_ky": 0,
        "thanh_vien": 0,
        "phan_bien": 0
    }'::jsonb,
    -- Ma tran phan quyen 2 tang theo vai tro (v1.2)
    phan_quyen_json JSONB NOT NULL DEFAULT '{
        "truong_hoi_dong": { "xuat_file_diem": true, "xuat_quyet_dinh": true, "nhap_ho_diem_tb": true, "quan_ly_dot": true, "khoa_dot": true },
        "truong_tieu_ban": { "xuat_file_diem": true, "xuat_quyet_dinh": false, "nhap_ho_diem_tb": false, "quan_ly_dot": false, "khoa_dot": false },
        "thu_ky": { "xuat_file_diem": true, "xuat_quyet_dinh": false, "nhap_ho_diem_tb": true, "quan_ly_dot": false, "khoa_dot": false },
        "thanh_vien": { "xuat_file_diem": false, "xuat_quyet_dinh": false, "nhap_ho_diem_tb": false, "quan_ly_dot": false, "khoa_dot": false }
    }'::jsonb,
    email_domain_cho_phep TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    CONSTRAINT chk_tt_weights_sum_100 CHECK (tt_trong_so_gvhd + tt_trong_so_hd = 100.00),
    CONSTRAINT chk_tn_weights_sum_100 CHECK (tn_trong_so_gvhd + tn_trong_so_hd = 100.00)
);

-- 3.5. Don vi thuc tap (Lab khoa / Doanh nghiep - GD2)
CREATE TABLE public.don_vi_thuc_tap (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ten_don_vi TEXT NOT NULL,
    loai public.loai_don_vi_tt_type NOT NULL,
    dia_chi TEXT,
    nguoi_huong_dan_ngoai TEXT,
    email_lien_he TEXT,
    sdt_lien_he TEXT,
    chi_tieu_lab INTEGER CHECK (chi_tieu_lab IS NULL OR chi_tieu_lab >= 0),
    dang_hoat_dong BOOLEAN NOT NULL DEFAULT true,
    ghi_chu TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3.6. Rubric theo phien ban (GD2)
CREATE TABLE public.rubric (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hoc_phan public.hoc_phan_type NOT NULL,
    ap_dung_cho public.rubric_target_type NOT NULL,
    phien_ban TEXT NOT NULL,
    ten_rubric TEXT NOT NULL,
    tieu_chi_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    dang_su_dung BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (hoc_phan, ap_dung_cho, phien_ban)
);

-- 3.7. Dot bao cao (1 dot = 1 bo quyet dinh)
CREATE TABLE public.dot_bao_cao (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hoc_phan public.hoc_phan_type NOT NULL,
    loai_dot public.loai_dot_type NOT NULL DEFAULT 'chinh_thuc',
    ten_dot TEXT NOT NULL,
    thang SMALLINT NOT NULL CHECK (thang BETWEEN 1 AND 12),
    nam SMALLINT NOT NULL CHECK (nam BETWEEN 2000 AND 2100),
    ma_mon TEXT NOT NULL,
    -- Trong so co dinh 2 dau diem GVHD + Hoi dong (A1)
    trong_so_gvhd NUMERIC(5,2) NOT NULL CHECK (trong_so_gvhd >= 0 AND trong_so_gvhd <= 100),
    trong_so_hd NUMERIC(5,2) NOT NULL CHECK (trong_so_hd >= 0 AND trong_so_hd <= 100),
    -- Rubric ap dung cho dot (GD2)
    rubric_gvhd_id UUID REFERENCES public.rubric(id) ON DELETE SET NULL,
    rubric_hd_id UUID REFERENCES public.rubric(id) ON DELETE SET NULL,
    -- Truong Hoi dong cap dot (v1.2 RBAC 2 tang; co the dong thoi la Truong tieu ban / TV)
    truong_hoi_dong_id UUID REFERENCES public.giang_vien(id) ON DELETE SET NULL,
    -- Thu muc Google Drive chung cua dot & cau hinh phan tu dong
    link_drive_dot TEXT,
    cau_hinh_phan_tu_dong_json JSONB NOT NULL DEFAULT '{
        "so_thanh_vien_moi_tb": 3,
        "giu_gv_da_gan": true,
        "tranh_gvhd_cham_nhom_minh": true,
        "gom_theo_tu_khoa": false
    }'::jsonb,
    -- So va ngay cac quyet dinh
    so_qd_phan_cong TEXT,
    ngay_qd_phan_cong DATE,
    so_qd_hoi_dong TEXT,
    ngay_qd_hoi_dong DATE,
    so_qd_cong_nhan TEXT,
    ngay_qd_cong_nhan DATE,
    so_to_trinh_dac_cach TEXT,
    ngay_to_trinh DATE,
    -- Snapshot cau hinh & the thuc tai thoi diem tao dot
    snapshot_cai_dat_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- Trang thai & khoa dot
    trang_thai public.trang_thai_dot_type NOT NULL DEFAULT 'nhap',
    locked_at TIMESTAMPTZ,
    locked_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    ly_do_mo_khoa TEXT,
    ghi_chu TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_dot_weights_sum_100 CHECK (trong_so_gvhd + trong_so_hd = 100.00)
);

-- 3.8. Tieu ban thuoc Dot bao cao
CREATE TABLE public.tieu_ban (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dot_id UUID NOT NULL REFERENCES public.dot_bao_cao(id) ON DELETE CASCADE,
    ten_tieu_ban TEXT NOT NULL,
    ngay_bao_ve DATE,
    gio_bat_dau TIME,
    gio_ket_thuc TIME,
    phong TEXT,
    thu_tu INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_tieu_ban_gio CHECK (
        gio_bat_dau IS NULL OR gio_ket_thuc IS NULL OR gio_ket_thuc > gio_bat_dau
    )
);

-- 3.9. Thanh vien hoi dong (Truong tieu ban / Thu ky / Thanh vien / Phan bien tuy chon)
CREATE TABLE public.thanh_vien_hoi_dong (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tieu_ban_id UUID NOT NULL REFERENCES public.tieu_ban(id) ON DELETE CASCADE,
    giang_vien_id UUID NOT NULL REFERENCES public.giang_vien(id) ON DELETE RESTRICT,
    vai_tro public.vai_tro_hd_type NOT NULL DEFAULT 'thanh_vien',
    snapshot_hoc_vi TEXT NOT NULL DEFAULT '',
    snapshot_ho_ten TEXT NOT NULL DEFAULT '',
    snapshot_chuc_vu TEXT NOT NULL DEFAULT '',
    thu_tu INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tieu_ban_id, giang_vien_id)
);

-- 3.10. Nhom de tai (ca nhan hoac nhom SV dung chung ten de tai, GVHD, Drive, tieu ban)
CREATE TABLE public.nhom_de_tai (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dot_id UUID NOT NULL REFERENCES public.dot_bao_cao(id) ON DELETE CASCADE,
    ma_nhom TEXT NOT NULL,
    hinh_thuc public.hinh_thuc_de_tai_type NOT NULL DEFAULT 'ca_nhan',
    ten_de_tai TEXT NOT NULL DEFAULT '',
    ten_de_tai_embedding vector(1536),
    gvhd_id UUID REFERENCES public.giang_vien(id) ON DELETE SET NULL,
    tieu_ban_id UUID REFERENCES public.tieu_ban(id) ON DELETE SET NULL,
    thu_tu_bao_ve INTEGER,
    link_drive_thu_muc TEXT,
    link_san_pham TEXT,
    tu_khoa TEXT[] NOT NULL DEFAULT '{}',
    ghi_chu_doc_truoc TEXT,
    ghi_chu TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (dot_id, ma_nhom)
);

-- 3.11. Luot bao cao (SV x Dot) - Diem rieng tung SV, co dinh 2 dau diem GVHD + Hoi dong
CREATE TABLE public.luot_bao_cao (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dot_id UUID NOT NULL REFERENCES public.dot_bao_cao(id) ON DELETE CASCADE,
    sinh_vien_mssv TEXT NOT NULL REFERENCES public.sinh_vien(mssv) ON DELETE RESTRICT,
    nhom_de_tai_id UUID REFERENCES public.nhom_de_tai(id) ON DELETE SET NULL,
    tieu_ban_id UUID REFERENCES public.tieu_ban(id) ON DELETE SET NULL,
    lan_thu SMALLINT NOT NULL DEFAULT 1 CHECK (lan_thu >= 1),
    gvhd_id UUID REFERENCES public.giang_vien(id) ON DELETE SET NULL,
    ten_de_tai TEXT,
    don_vi_thuc_tap_id UUID REFERENCES public.don_vi_thuc_tap(id) ON DELETE SET NULL,
    -- Trang thai du thi
    trang_thai_du_thi public.trang_thai_du_thi_type NOT NULL DEFAULT 'binh_thuong',
    -- Dau diem 1: GVHD
    diem_gvhd NUMERIC(4,2) CHECK (diem_gvhd IS NULL OR (diem_gvhd >= 0 AND diem_gvhd <= 10)),
    chi_tiet_rubric_gvhd_json JSONB,
    -- Dau diem 2: Hoi dong (nhap tay HOAC tinh tu diem_thanh_vien_hd)
    diem_hd_nhap_tay NUMERIC(4,2) CHECK (diem_hd_nhap_tay IS NULL OR (diem_hd_nhap_tay >= 0 AND diem_hd_nhap_tay <= 10)),
    diem_hd_tinh_toan NUMERIC(6,4),
    chenh_lech_hd NUMERIC(4,2),
    -- Thong tin dac cach
    dac_cach_loai TEXT,
    dac_cach_so_qd TEXT,
    dac_cach_diem_quy_doi NUMERIC(4,2) CHECK (dac_cach_diem_quy_doi IS NULL OR (dac_cach_diem_quy_doi >= 0 AND dac_cach_diem_quy_doi <= 10)),
    -- Ket qua tu dong tinh boi trigger
    diem_tong NUMERIC(4,1),
    ket_qua public.ket_qua_type NOT NULL DEFAULT 'chua_co',
    ly_do_khong_dat TEXT,
    -- Defense Live & Luu tru bo sung
    noi_dung_hoi_dap TEXT,
    link_bao_cao TEXT,
    link_san_pham TEXT,
    ghi_chu TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (dot_id, sinh_vien_mssv)
);

-- 3.12. Diem tung thanh vien hoi dong (tach bang de cham QR dong thoi khong xung dot)
CREATE TABLE public.diem_thanh_vien_hd (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    luot_id UUID NOT NULL REFERENCES public.luot_bao_cao(id) ON DELETE CASCADE,
    thanh_vien_id UUID NOT NULL REFERENCES public.thanh_vien_hoi_dong(id) ON DELETE CASCADE,
    diem NUMERIC(4,2) NOT NULL CHECK (diem >= 0 AND diem <= 10),
    chi_tiet_rubric_json JSONB,
    nhan_xet TEXT,
    nguon_nhap public.nguon_nhap_diem_type NOT NULL DEFAULT 'thu_ky',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (luot_id, thanh_vien_id)
);

-- 3.13. Phien cham QR tam thoi cho tung Tieu ban (GD2)
CREATE TABLE public.qr_grading_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tieu_ban_id UUID NOT NULL REFERENCES public.tieu_ban(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE,
    pin_hash TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3.14. Kho mau tai lieu Word dong (docxtemplater)
CREATE TABLE public.doc_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loai_mau public.loai_mau_doc_type NOT NULL,
    ten_mau TEXT NOT NULL,
    storage_path TEXT NOT NULL,
    bien_ho_tro_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    dang_su_dung BOOLEAN NOT NULL DEFAULT true,
    uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3.15. Dang ky nguyen vong GVHD & Lab / Doanh nghiep (GD3)
CREATE TABLE public.dang_ky_nguyen_vong (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sinh_vien_mssv TEXT NOT NULL REFERENCES public.sinh_vien(mssv) ON DELETE CASCADE,
    hoc_phan public.hoc_phan_type NOT NULL,
    dot_id UUID REFERENCES public.dot_bao_cao(id) ON DELETE SET NULL,
    ma_nhom_de_xuat TEXT,
    gvhd_nv1_id UUID REFERENCES public.giang_vien(id) ON DELETE SET NULL,
    gvhd_nv2_id UUID REFERENCES public.giang_vien(id) ON DELETE SET NULL,
    don_vi_thuc_tap_id UUID REFERENCES public.don_vi_thuc_tap(id) ON DELETE SET NULL,
    ten_de_tai_de_xuat TEXT,
    trang_thai public.trang_thai_dk_type NOT NULL DEFAULT 'cho_duyet',
    gvhd_duoc_phan_id UUID REFERENCES public.giang_vien(id) ON DELETE SET NULL,
    ghi_chu_duyet TEXT,
    duyet_boi UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    duyet_luc TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3.16. Nhat ky chinh sua (Audit Logs - append-only)
CREATE TABLE public.audit_logs (
    id BIGSERIAL PRIMARY KEY,
    thoi_gian TIMESTAMPTZ NOT NULL DEFAULT now(),
    actor_id UUID,
    actor_email TEXT,
    hanh_dong TEXT NOT NULL,
    bang_du_lieu TEXT NOT NULL,
    ban_ghi_id TEXT NOT NULL,
    dot_id UUID,
    gia_tri_cu JSONB,
    gia_tri_moi JSONB,
    ly_do TEXT
);

-- 3.17. Trang thai doc truoc & ghi chu phan bien rieng tung thanh vien HD (v1.2)
CREATE TABLE public.nhom_doc_truoc_tv (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nhom_de_tai_id UUID NOT NULL REFERENCES public.nhom_de_tai(id) ON DELETE CASCADE,
    giang_vien_id UUID NOT NULL REFERENCES public.giang_vien(id) ON DELETE CASCADE,
    da_doc BOOLEAN NOT NULL DEFAULT false,
    ghi_chu TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (nhom_de_tai_id, giang_vien_id)
);

-- -----------------------------------------------------------------------------
-- 4. INDEXES
-- -----------------------------------------------------------------------------
CREATE INDEX idx_sinh_vien_khoa_lop ON public.sinh_vien (khoa_hoc, lop);
CREATE INDEX idx_sinh_vien_fullname_trgm ON public.sinh_vien USING gin ((ho_dem || ' ' || ten) gin_trgm_ops);
CREATE INDEX idx_giang_vien_hoten_trgm ON public.giang_vien USING gin (ho_ten gin_trgm_ops);
CREATE INDEX idx_nhom_dot ON public.nhom_de_tai (dot_id);
CREATE INDEX idx_nhom_tieu_ban ON public.nhom_de_tai (tieu_ban_id);
CREATE INDEX idx_nhom_gvhd ON public.nhom_de_tai (gvhd_id);
CREATE INDEX idx_nhom_de_tai_trgm ON public.nhom_de_tai USING gin (ten_de_tai gin_trgm_ops);
CREATE INDEX idx_luot_bao_cao_dot ON public.luot_bao_cao (dot_id);
CREATE INDEX idx_luot_bao_cao_sv ON public.luot_bao_cao (sinh_vien_mssv);
CREATE INDEX idx_luot_nhom_de_tai ON public.luot_bao_cao (nhom_de_tai_id);
CREATE INDEX idx_luot_bao_cao_tieu_ban ON public.luot_bao_cao (tieu_ban_id);
CREATE INDEX idx_luot_bao_cao_gvhd ON public.luot_bao_cao (gvhd_id);
CREATE INDEX idx_luot_bao_cao_don_vi_tt ON public.luot_bao_cao (don_vi_thuc_tap_id);
CREATE INDEX idx_diem_tv_luot ON public.diem_thanh_vien_hd (luot_id);
CREATE INDEX idx_diem_tv_member ON public.diem_thanh_vien_hd (thanh_vien_id);
CREATE INDEX idx_tieu_ban_dot ON public.tieu_ban (dot_id);
CREATE INDEX idx_tv_hd_tieu_ban ON public.thanh_vien_hoi_dong (tieu_ban_id);
CREATE INDEX idx_tv_hd_gv ON public.thanh_vien_hoi_dong (giang_vien_id);
CREATE INDEX idx_audit_logs_dot_time ON public.audit_logs (dot_id, thoi_gian DESC);
CREATE INDEX idx_audit_logs_table_record ON public.audit_logs (bang_du_lieu, ban_ghi_id);
CREATE INDEX idx_dk_nv_sv_hp ON public.dang_ky_nguyen_vong (sinh_vien_mssv, hoc_phan);
CREATE INDEX idx_dot_truong_hoi_dong ON public.dot_bao_cao (truong_hoi_dong_id);
CREATE INDEX idx_nhom_doc_truoc_tv_nhom ON public.nhom_doc_truoc_tv (nhom_de_tai_id);
CREATE INDEX idx_nhom_doc_truoc_tv_gv ON public.nhom_doc_truoc_tv (giang_vien_id);
-- Note: Sau khi co du du lieu embedding (GD3), bat index HNSW tren nhom_de_tai:
-- CREATE INDEX idx_nhom_de_tai_embedding ON public.nhom_de_tai USING hnsw (ten_de_tai_embedding vector_cosine_ops);

-- -----------------------------------------------------------------------------
-- 5. AUTH HELPER FUNCTIONS
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_giang_vien_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT giang_vien_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_sinh_vien_mssv()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT sinh_vien_mssv FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_batch_chair(p_dot_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.dot_bao_cao d
        WHERE d.id = p_dot_id
          AND d.truong_hoi_dong_id = public.current_giang_vien_id()
    );
$$;

-- Tu dong tao profile khi user dang nhap OAuth lan dau
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_gv_id UUID;
    v_mssv TEXT;
    v_role public.app_role := 'student';
BEGIN
    SELECT id INTO v_gv_id FROM public.giang_vien WHERE lower(email) = lower(NEW.email) LIMIT 1;
    IF v_gv_id IS NOT NULL THEN
        v_role := 'lecturer';
    ELSE
        SELECT mssv INTO v_mssv FROM public.sinh_vien WHERE lower(email) = lower(NEW.email) LIMIT 1;
        v_role := 'student';
    END IF;

    INSERT INTO public.profiles (id, email, full_name, role, giang_vien_id, sinh_vien_mssv)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', NEW.email),
        v_role,
        v_gv_id,
        v_mssv
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- -----------------------------------------------------------------------------
-- 6. BUSINESS LOGIC TRIGGERS & FUNCTIONS
-- -----------------------------------------------------------------------------

-- 6.1. Snapshot cau hinh & the thuc khi tao dot moi
CREATE OR REPLACE FUNCTION public.fn_snapshot_dot_cai_dat()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_cd public.cai_dat%ROWTYPE;
BEGIN
    SELECT * INTO v_cd FROM public.cai_dat WHERE id = 1;
    IF FOUND THEN
        IF NEW.trong_so_gvhd IS NULL OR NEW.trong_so_hd IS NULL THEN
            IF NEW.hoc_phan = 'TT' THEN
                NEW.trong_so_gvhd := v_cd.tt_trong_so_gvhd;
                NEW.trong_so_hd := v_cd.tt_trong_so_hd;
            ELSE
                NEW.trong_so_gvhd := v_cd.tn_trong_so_gvhd;
                NEW.trong_so_hd := v_cd.tn_trong_so_hd;
            END IF;
        END IF;

        IF NEW.ma_mon IS NULL OR btrim(NEW.ma_mon) = '' THEN
            NEW.ma_mon := CASE WHEN NEW.hoc_phan = 'TT' THEN v_cd.ma_mon_tt ELSE v_cd.ma_mon_tn END;
        END IF;

        IF NEW.snapshot_cai_dat_json IS NULL OR NEW.snapshot_cai_dat_json = '{}'::jsonb THEN
            NEW.snapshot_cai_dat_json := jsonb_build_object(
                'diem_dat', v_cd.diem_dat,
                'bat_diem_liet_thanh_phan', v_cd.bat_diem_liet_thanh_phan,
                'nguong_diem_liet_gvhd', v_cd.nguong_diem_liet_gvhd,
                'nguong_diem_liet_hd', v_cd.nguong_diem_liet_hd,
                'nguong_canh_bao_lech_hd', v_cd.nguong_canh_bao_lech_hd,
                'dac_cach_hien_trong_qd_hd', v_cd.dac_cach_hien_trong_qd_hd,
                'kiem_tra_tien_quyet_tt_truoc_tn', v_cd.kiem_tra_tien_quyet_tt_truoc_tn,
                'the_thuc_qd_json', v_cd.the_thuc_qd_json
            );
        END IF;
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_dot_snapshot_cai_dat
    BEFORE INSERT ON public.dot_bao_cao
    FOR EACH ROW EXECUTE FUNCTION public.fn_snapshot_dot_cai_dat();

-- 6.2. Snapshot hoc vi / ho ten / chuc vu khi them thanh vien hoi dong
CREATE OR REPLACE FUNCTION public.fn_snapshot_thanh_vien_hd()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_gv public.giang_vien%ROWTYPE;
BEGIN
    SELECT * INTO v_gv FROM public.giang_vien WHERE id = NEW.giang_vien_id;
    IF FOUND THEN
        IF btrim(COALESCE(NEW.snapshot_ho_ten, '')) = '' THEN
            NEW.snapshot_ho_ten := v_gv.ho_ten;
        END IF;
        IF btrim(COALESCE(NEW.snapshot_hoc_vi, '')) = '' THEN
            NEW.snapshot_hoc_vi := v_gv.hoc_vi;
        END IF;
        IF btrim(COALESCE(NEW.snapshot_chuc_vu, '')) = '' THEN
            NEW.snapshot_chuc_vu := v_gv.chuc_vu;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_tv_hd_snapshot
    BEFORE INSERT ON public.thanh_vien_hoi_dong
    FOR EACH ROW EXECUTE FUNCTION public.fn_snapshot_thanh_vien_hd();

-- 6.3. Ke thua tieu_ban_id, gvhd_id, ten_de_tai tu nhom_de_tai khi tao luot_bao_cao
CREATE OR REPLACE FUNCTION public.fn_inherit_nhom_on_luot_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_nhom public.nhom_de_tai%ROWTYPE;
BEGIN
    IF NEW.nhom_de_tai_id IS NOT NULL THEN
        SELECT * INTO v_nhom FROM public.nhom_de_tai WHERE id = NEW.nhom_de_tai_id;
        IF FOUND THEN
            IF NEW.tieu_ban_id IS NULL THEN
                NEW.tieu_ban_id := v_nhom.tieu_ban_id;
            END IF;
            IF NEW.gvhd_id IS NULL THEN
                NEW.gvhd_id := v_nhom.gvhd_id;
            END IF;
            IF btrim(COALESCE(NEW.ten_de_tai, '')) = '' THEN
                NEW.ten_de_tai := v_nhom.ten_de_tai;
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_luot_inherit_nhom
    BEFORE INSERT ON public.luot_bao_cao
    FOR EACH ROW EXECUTE FUNCTION public.fn_inherit_nhom_on_luot_insert();

-- 6.4. Dong bo tieu_ban_id, gvhd_id, ten_de_tai tu nhom_de_tai xuong moi thanh vien trong nhom
CREATE OR REPLACE FUNCTION public.fn_sync_luot_from_nhom_de_tai()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF (NEW.tieu_ban_id IS DISTINCT FROM OLD.tieu_ban_id)
       OR (NEW.gvhd_id IS DISTINCT FROM OLD.gvhd_id)
       OR (NEW.ten_de_tai IS DISTINCT FROM OLD.ten_de_tai) THEN
        UPDATE public.luot_bao_cao
        SET tieu_ban_id = NEW.tieu_ban_id,
            gvhd_id = NEW.gvhd_id,
            ten_de_tai = NEW.ten_de_tai,
            updated_at = now()
        WHERE nhom_de_tai_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_nhom_sync_luots
    AFTER UPDATE ON public.nhom_de_tai
    FOR EACH ROW EXECUTE FUNCTION public.fn_sync_luot_from_nhom_de_tai();

-- 6.5. Tu dong danh so lan_thu (khong dem luot hoan_rut)
CREATE OR REPLACE FUNCTION public.fn_auto_assign_lan_thu()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_hoc_phan public.hoc_phan_type;
    v_prev_count INTEGER;
BEGIN
    IF NEW.lan_thu IS NULL OR NEW.lan_thu <= 1 THEN
        SELECT hoc_phan INTO v_hoc_phan FROM public.dot_bao_cao WHERE id = NEW.dot_id;
        SELECT COUNT(*) INTO v_prev_count
        FROM public.luot_bao_cao l
        JOIN public.dot_bao_cao d ON d.id = l.dot_id
        WHERE l.sinh_vien_mssv = NEW.sinh_vien_mssv
          AND d.hoc_phan = v_hoc_phan
          AND l.dot_id <> NEW.dot_id
          AND l.trang_thai_du_thi <> 'hoan_rut';
        NEW.lan_thu := v_prev_count + 1;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_luot_auto_lan_thu
    BEFORE INSERT ON public.luot_bao_cao
    FOR EACH ROW EXECUTE FUNCTION public.fn_auto_assign_lan_thu();

-- 6.6. Chan sua / xoa moi du lieu thuoc dot da_khoa
CREATE OR REPLACE FUNCTION public.fn_prevent_locked_batch_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_dot_id UUID;
    v_status public.trang_thai_dot_type;
    v_role public.app_role;
BEGIN
    IF TG_TABLE_NAME = 'dot_bao_cao' THEN
        IF TG_OP = 'DELETE' AND OLD.trang_thai = 'da_khoa' THEN
            RAISE EXCEPTION 'Dot bao cao da khoa, khong the xoa.';
        END IF;
        IF TG_OP = 'UPDATE' AND OLD.trang_thai = 'da_khoa' THEN
            v_role := public.current_app_role();
            -- Chi cho phep admin mo khoa: da_khoa -> hoan_tat kem ly do
            IF NEW.trang_thai = 'hoan_tat' AND (v_role = 'admin' OR current_user IN ('postgres', 'service_role')) THEN
                IF btrim(COALESCE(NEW.ly_do_mo_khoa, '')) = '' THEN
                    RAISE EXCEPTION 'Vui long nhap ly do khi mo khoa dot bao cao.';
                END IF;
                NEW.locked_at := NULL;
                NEW.locked_by := NULL;
                NEW.updated_at := now();
                RETURN NEW;
            ELSE
                RAISE EXCEPTION 'Dot bao cao da khoa. Chi Admin moi co quyen mo khoa truoc khi chinh sua.';
            END IF;
        END IF;
        IF TG_OP = 'UPDATE' AND NEW.trang_thai = 'da_khoa' AND OLD.trang_thai <> 'da_khoa' THEN
            NEW.locked_at := now();
            NEW.locked_by := auth.uid();
        END IF;
        IF TG_OP = 'UPDATE' THEN
            NEW.updated_at := now();
            RETURN NEW;
        END IF;
        RETURN OLD;
    END IF;

    -- Cac bang con: tim dot_id (tach ro TG_OP de an toan tren moi phien ban PostgreSQL)
    IF TG_TABLE_NAME = 'tieu_ban' THEN
        v_dot_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.dot_id ELSE NEW.dot_id END;
    ELSIF TG_TABLE_NAME = 'nhom_de_tai' THEN
        v_dot_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.dot_id ELSE NEW.dot_id END;
    ELSIF TG_TABLE_NAME = 'luot_bao_cao' THEN
        v_dot_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.dot_id ELSE NEW.dot_id END;
    ELSIF TG_TABLE_NAME = 'thanh_vien_hoi_dong' THEN
        SELECT tb.dot_id INTO v_dot_id
        FROM public.tieu_ban tb
        WHERE tb.id = CASE WHEN TG_OP = 'DELETE' THEN OLD.tieu_ban_id ELSE NEW.tieu_ban_id END;
    ELSIF TG_TABLE_NAME = 'diem_thanh_vien_hd' THEN
        SELECT l.dot_id INTO v_dot_id
        FROM public.luot_bao_cao l
        WHERE l.id = CASE WHEN TG_OP = 'DELETE' THEN OLD.luot_id ELSE NEW.luot_id END;
    ELSIF TG_TABLE_NAME = 'nhom_doc_truoc_tv' THEN
        SELECT n.dot_id INTO v_dot_id
        FROM public.nhom_de_tai n
        WHERE n.id = CASE WHEN TG_OP = 'DELETE' THEN OLD.nhom_de_tai_id ELSE NEW.nhom_de_tai_id END;
    END IF;

    IF v_dot_id IS NOT NULL THEN
        SELECT trang_thai INTO v_status FROM public.dot_bao_cao WHERE id = v_dot_id;
        IF v_status = 'da_khoa' THEN
            RAISE EXCEPTION 'Dot bao cao (%) da khoa, khong the thay doi du lieu trong %.', v_dot_id, TG_TABLE_NAME;
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_lock_dot_bao_cao
    BEFORE UPDATE OR DELETE ON public.dot_bao_cao
    FOR EACH ROW EXECUTE FUNCTION public.fn_prevent_locked_batch_mutation();

CREATE TRIGGER trg_lock_tieu_ban
    BEFORE INSERT OR UPDATE OR DELETE ON public.tieu_ban
    FOR EACH ROW EXECUTE FUNCTION public.fn_prevent_locked_batch_mutation();

CREATE TRIGGER trg_lock_thanh_vien_hd
    BEFORE INSERT OR UPDATE OR DELETE ON public.thanh_vien_hoi_dong
    FOR EACH ROW EXECUTE FUNCTION public.fn_prevent_locked_batch_mutation();

CREATE TRIGGER trg_lock_nhom_de_tai
    BEFORE INSERT OR UPDATE OR DELETE ON public.nhom_de_tai
    FOR EACH ROW EXECUTE FUNCTION public.fn_prevent_locked_batch_mutation();

CREATE TRIGGER trg_lock_nhom_doc_truoc_tv
    BEFORE INSERT OR UPDATE OR DELETE ON public.nhom_doc_truoc_tv
    FOR EACH ROW EXECUTE FUNCTION public.fn_prevent_locked_batch_mutation();

CREATE TRIGGER trg_lock_luot_bao_cao
    BEFORE INSERT OR UPDATE OR DELETE ON public.luot_bao_cao
    FOR EACH ROW EXECUTE FUNCTION public.fn_prevent_locked_batch_mutation();

CREATE TRIGGER trg_lock_diem_thanh_vien_hd
    BEFORE INSERT OR UPDATE OR DELETE ON public.diem_thanh_vien_hd
    FOR EACH ROW EXECUTE FUNCTION public.fn_prevent_locked_batch_mutation();

-- 6.7. Tinh diem tong & ket qua (Single Source of Truth, khong de quy)
CREATE OR REPLACE FUNCTION public.fn_recalculate_luot_score()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_dot public.dot_bao_cao%ROWTYPE;
    v_cd public.cai_dat%ROWTYPE;
    v_diem_dat NUMERIC(4,2);
    v_bat_diem_liet BOOLEAN;
    v_liet_gvhd NUMERIC(4,2);
    v_liet_hd NUMERIC(4,2);
    v_tv_count INTEGER := 0;
    v_tv_avg NUMERIC;
    v_tv_min NUMERIC;
    v_tv_max NUMERIC;
    v_diem_hd NUMERIC;
BEGIN
    SELECT * INTO v_dot FROM public.dot_bao_cao WHERE id = NEW.dot_id;
    SELECT * INTO v_cd FROM public.cai_dat WHERE id = 1;

    -- Doc nguong tu snapshot cua dot, fallback ve cai_dat neu thieu
    v_diem_dat := COALESCE((v_dot.snapshot_cai_dat_json ->> 'diem_dat')::numeric, v_cd.diem_dat, 5.00);
    v_bat_diem_liet := COALESCE((v_dot.snapshot_cai_dat_json ->> 'bat_diem_liet_thanh_phan')::boolean, v_cd.bat_diem_liet_thanh_phan, false);
    v_liet_gvhd := COALESCE((v_dot.snapshot_cai_dat_json ->> 'nguong_diem_liet_gvhd')::numeric, v_cd.nguong_diem_liet_gvhd, 5.00);
    v_liet_hd := COALESCE((v_dot.snapshot_cai_dat_json ->> 'nguong_diem_liet_hd')::numeric, v_cd.nguong_diem_liet_hd, 5.00);

    -- Tinh trung binh chinh xac diem cac thanh vien hoi dong (khong lam tron trung gian)
    IF NEW.id IS NOT NULL THEN
        SELECT COUNT(*), AVG(diem), MIN(diem), MAX(diem)
        INTO v_tv_count, v_tv_avg, v_tv_min, v_tv_max
        FROM public.diem_thanh_vien_hd
        WHERE luot_id = NEW.id;
    END IF;

    IF v_tv_count > 0 THEN
        NEW.diem_hd_tinh_toan := ROUND(v_tv_avg, 4);
        v_diem_hd := v_tv_avg; -- giu nguyen do chinh xac khi nhan trong so
        IF v_tv_count >= 2 THEN
            NEW.chenh_lech_hd := ROUND(v_tv_max - v_tv_min, 2);
        ELSE
            NEW.chenh_lech_hd := 0;
        END IF;
    ELSE
        NEW.diem_hd_tinh_toan := CASE WHEN NEW.diem_hd_nhap_tay IS NOT NULL THEN NEW.diem_hd_nhap_tay::numeric(6,4) ELSE NULL END;
        v_diem_hd := NEW.diem_hd_nhap_tay;
        NEW.chenh_lech_hd := NULL;
    END IF;

    -- Xet theo thu tu uu tien: hoan_rut -> dac_cach -> vang -> binh_thuong
    NEW.ly_do_khong_dat := NULL;

    IF NEW.trang_thai_du_thi = 'hoan_rut' THEN
        NEW.diem_tong := NULL;
        NEW.ket_qua := 'chua_co';

    ELSIF NEW.trang_thai_du_thi = 'dac_cach' THEN
        IF NEW.dac_cach_diem_quy_doi IS NOT NULL THEN
            NEW.diem_tong := ROUND(NEW.dac_cach_diem_quy_doi::numeric, 1);
            IF NEW.diem_tong >= v_diem_dat THEN
                NEW.ket_qua := 'dat';
            ELSE
                NEW.ket_qua := 'khong_dat';
                NEW.ly_do_khong_dat := 'Diem quy doi dac cach duoi diem dat';
            END IF;
        ELSE
            NEW.diem_tong := NULL;
            NEW.ket_qua := 'chua_co';
        END IF;

    ELSIF NEW.trang_thai_du_thi = 'vang' THEN
        NEW.diem_tong := 0.0;
        NEW.ket_qua := 'khong_dat';
        NEW.ly_do_khong_dat := 'Vang mat';

    ELSE -- binh_thuong
        IF NEW.diem_gvhd IS NOT NULL AND v_diem_hd IS NOT NULL THEN
            NEW.diem_tong := ROUND(
                (NEW.diem_gvhd::numeric * v_dot.trong_so_gvhd / 100.0)
                + (v_diem_hd::numeric * v_dot.trong_so_hd / 100.0),
                1
            );

            IF v_bat_diem_liet AND NEW.diem_gvhd < v_liet_gvhd THEN
                NEW.ket_qua := 'khong_dat';
                NEW.ly_do_khong_dat := 'Diem GVHD duoi nguong liet';
            ELSIF v_bat_diem_liet AND v_diem_hd < v_liet_hd THEN
                NEW.ket_qua := 'khong_dat';
                NEW.ly_do_khong_dat := 'Diem Hoi dong duoi nguong liet';
            ELSIF NEW.diem_tong >= v_diem_dat THEN
                NEW.ket_qua := 'dat';
            ELSE
                NEW.ket_qua := 'khong_dat';
                NEW.ly_do_khong_dat := 'Diem tong duoi diem dat';
            END IF;
        ELSE
            NEW.diem_tong := NULL;
            NEW.ket_qua := 'chua_co';
        END IF;
    END IF;

    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_luot_recalculate_score
    BEFORE INSERT OR UPDATE ON public.luot_bao_cao
    FOR EACH ROW EXECUTE FUNCTION public.fn_recalculate_luot_score();

-- Khi diem_thanh_vien_hd thay doi -> cham vao luot_bao_cao de kich hoat BEFORE trigger
CREATE OR REPLACE FUNCTION public.fn_touch_luot_from_member_grade()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_luot_id UUID;
BEGIN
    v_luot_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.luot_id ELSE NEW.luot_id END;
    UPDATE public.luot_bao_cao SET updated_at = now() WHERE id = v_luot_id;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_diem_tv_touch_luot
    AFTER INSERT OR UPDATE OR DELETE ON public.diem_thanh_vien_hd
    FOR EACH ROW EXECUTE FUNCTION public.fn_touch_luot_from_member_grade();

-- Khi trong so hoac snapshot_cai_dat_json cua dot thay doi -> tinh lai cac luot
CREATE OR REPLACE FUNCTION public.fn_touch_luots_from_dot()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF (NEW.trong_so_gvhd IS DISTINCT FROM OLD.trong_so_gvhd)
       OR (NEW.trong_so_hd IS DISTINCT FROM OLD.trong_so_hd)
       OR (NEW.snapshot_cai_dat_json IS DISTINCT FROM OLD.snapshot_cai_dat_json) THEN
        UPDATE public.luot_bao_cao SET updated_at = now() WHERE dot_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_dot_touch_luots
    AFTER UPDATE ON public.dot_bao_cao
    FOR EACH ROW EXECUTE FUNCTION public.fn_touch_luots_from_dot();

-- 6.8. Trigger tu dong ghi Audit Log
CREATE OR REPLACE FUNCTION public.fn_audit_log_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_email TEXT;
    v_dot_id UUID;
    v_record_id TEXT;
    v_old JSONB := NULL;
    v_new JSONB := NULL;
    v_ly_do TEXT := NULL;
BEGIN
    SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();

    IF TG_OP = 'DELETE' THEN
        v_old := to_jsonb(OLD);
    ELSIF TG_OP = 'INSERT' THEN
        v_new := to_jsonb(NEW);
    ELSE
        v_old := to_jsonb(OLD);
        v_new := to_jsonb(NEW);
        IF (v_old - 'updated_at') = (v_new - 'updated_at') THEN
            RETURN NEW;
        END IF;
    END IF;

    IF TG_TABLE_NAME = 'dot_bao_cao' THEN
        v_dot_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
        v_record_id := v_dot_id::text;
        IF TG_OP = 'UPDATE' AND OLD.trang_thai = 'da_khoa' AND NEW.trang_thai = 'hoan_tat' THEN
            v_ly_do := NEW.ly_do_mo_khoa;
        END IF;
    ELSIF TG_TABLE_NAME = 'nhom_de_tai' THEN
        v_dot_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.dot_id ELSE NEW.dot_id END;
        v_record_id := (CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END)::text;
        v_old := CASE WHEN v_old IS NOT NULL THEN v_old - 'ten_de_tai_embedding' ELSE NULL END;
        v_new := CASE WHEN v_new IS NOT NULL THEN v_new - 'ten_de_tai_embedding' ELSE NULL END;
    ELSIF TG_TABLE_NAME = 'luot_bao_cao' THEN
        v_dot_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.dot_id ELSE NEW.dot_id END;
        v_record_id := (CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END)::text;
    ELSIF TG_TABLE_NAME = 'diem_thanh_vien_hd' THEN
        SELECT l.dot_id INTO v_dot_id
        FROM public.luot_bao_cao l
        WHERE l.id = CASE WHEN TG_OP = 'DELETE' THEN OLD.luot_id ELSE NEW.luot_id END;
        v_record_id := (CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END)::text;
    ELSIF TG_TABLE_NAME = 'cai_dat' THEN
        v_dot_id := NULL;
        v_record_id := '1';
    END IF;

    INSERT INTO public.audit_logs (
        actor_id, actor_email, hanh_dong, bang_du_lieu, ban_ghi_id, dot_id, gia_tri_cu, gia_tri_moi, ly_do
    ) VALUES (
        auth.uid(), v_email, TG_OP, TG_TABLE_NAME, v_record_id, v_dot_id, v_old, v_new, v_ly_do
    );

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_audit_dot_bao_cao
    AFTER INSERT OR UPDATE OR DELETE ON public.dot_bao_cao
    FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_changes();

CREATE TRIGGER trg_audit_nhom_de_tai
    AFTER INSERT OR UPDATE OR DELETE ON public.nhom_de_tai
    FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_changes();

CREATE TRIGGER trg_audit_luot_bao_cao
    AFTER INSERT OR UPDATE OR DELETE ON public.luot_bao_cao
    FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_changes();

CREATE TRIGGER trg_audit_diem_tv_hd
    AFTER INSERT OR UPDATE OR DELETE ON public.diem_thanh_vien_hd
    FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_changes();

CREATE TRIGGER trg_audit_cai_dat
    AFTER UPDATE ON public.cai_dat
    FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_changes();

-- -----------------------------------------------------------------------------
-- 7. VIEWS FOR DASHBOARD, PRE-DEFENSE REVIEW, RETAKE LIST & REMUNERATION
-- -----------------------------------------------------------------------------

-- 7.1. Trang thai tong hop cua tung Sinh vien theo tung Hoc phan (TT / TN)
CREATE OR REPLACE VIEW public.v_trang_thai_sinh_vien AS
WITH hp_list AS (
    SELECT unnest(ARRAY['TT', 'TN']::public.hoc_phan_type[]) AS hoc_phan
),
sv_hp AS (
    SELECT sv.mssv, sv.ho_dem, sv.ten, sv.lop, sv.khoa_hoc, h.hoc_phan
    FROM public.sinh_vien sv
    CROSS JOIN hp_list h
),
luot_stats AS (
    SELECT
        l.sinh_vien_mssv,
        d.hoc_phan,
        COUNT(*) FILTER (WHERE l.trang_thai_du_thi <> 'hoan_rut') AS so_lan_da_lam,
        BOOL_OR(l.ket_qua = 'dat') AS co_luot_dat,
        BOOL_OR(l.trang_thai_du_thi <> 'hoan_rut' AND l.ket_qua = 'chua_co') AS co_luot_dang_lam,
        MAX(l.diem_tong) AS diem_cao_nhat,
        (ARRAY_AGG(l.ket_qua ORDER BY d.nam DESC, d.thang DESC, l.lan_thu DESC)
            FILTER (WHERE l.trang_thai_du_thi <> 'hoan_rut'))[1] AS ket_qua_gan_nhat,
        (ARRAY_AGG(l.dot_id ORDER BY d.nam DESC, d.thang DESC, l.lan_thu DESC)
            FILTER (WHERE l.trang_thai_du_thi <> 'hoan_rut'))[1] AS dot_gan_nhat_id,
        (ARRAY_AGG(l.diem_tong ORDER BY d.nam DESC, d.thang DESC, l.lan_thu DESC)
            FILTER (WHERE l.trang_thai_du_thi <> 'hoan_rut'))[1] AS diem_gan_nhat
    FROM public.luot_bao_cao l
    JOIN public.dot_bao_cao d ON d.id = l.dot_id
    GROUP BY l.sinh_vien_mssv, d.hoc_phan
)
SELECT
    sh.mssv,
    sh.ho_dem,
    sh.ten,
    sh.lop,
    sh.khoa_hoc,
    sh.hoc_phan,
    COALESCE(ls.so_lan_da_lam, 0) AS so_lan_da_lam,
    ls.diem_cao_nhat,
    ls.diem_gan_nhat,
    ls.dot_gan_nhat_id,
    CASE
        WHEN COALESCE(ls.co_luot_dat, false) THEN 'dat'
        WHEN COALESCE(ls.co_luot_dang_lam, false) THEN 'dang_lam'
        WHEN ls.ket_qua_gan_nhat = 'khong_dat' THEN 'cho_lam_lai'
        ELSE 'chua_lam'
    END AS trang_thai_hp
FROM sv_hp sh
LEFT JOIN luot_stats ls
  ON ls.sinh_vien_mssv = sh.mssv AND ls.hoc_phan = sh.hoc_phan;

-- 7.2. Danh sach SV cho lam lai (gop nhieu khoa)
CREATE OR REPLACE VIEW public.v_cho_lam_lai AS
SELECT
    v.mssv,
    v.ho_dem,
    v.ten,
    v.lop,
    v.khoa_hoc,
    v.hoc_phan,
    v.so_lan_da_lam,
    v.diem_gan_nhat,
    v.dot_gan_nhat_id,
    d.ten_dot AS ten_dot_rot_gan_nhat,
    d.thang AS thang_rot,
    d.nam AS nam_rot
FROM public.v_trang_thai_sinh_vien v
LEFT JOIN public.dot_bao_cao d ON d.id = v.dot_gan_nhat_id
WHERE v.trang_thai_hp = 'cho_lam_lai';

-- 7.3. Ho so doc truoc cho Hoi dong (kem link thu muc Google Drive cua tung nhom)
CREATE OR REPLACE VIEW public.v_ho_so_doc_truoc_tieu_ban AS
SELECT
    n.id AS nhom_de_tai_id,
    n.dot_id,
    d.ten_dot,
    d.hoc_phan,
    n.tieu_ban_id,
    tb.ten_tieu_ban,
    tb.ngay_bao_ve,
    tb.gio_bat_dau,
    tb.gio_ket_thuc,
    tb.phong,
    n.ma_nhom,
    n.hinh_thuc,
    n.ten_de_tai,
    n.thu_tu_bao_ve,
    n.gvhd_id,
    NULLIF(btrim(COALESCE(gv.hoc_vi || ' ', '') || COALESCE(gv.ho_ten, '')), '') AS ten_gvhd,
    n.link_drive_thu_muc,
    (btrim(COALESCE(n.link_drive_thu_muc, '')) <> '') AS da_nop_drive,
    n.link_san_pham,
    n.ghi_chu_doc_truoc,
    COALESCE(
        (
            SELECT JSONB_AGG(
                JSONB_BUILD_OBJECT(
                    'giang_vien_id', dt.giang_vien_id,
                    'ho_ten', NULLIF(btrim(COALESCE(gv2.hoc_vi || ' ', '') || COALESCE(gv2.ho_ten, '')), ''),
                    'da_doc', dt.da_doc,
                    'ghi_chu', dt.ghi_chu,
                    'updated_at', dt.updated_at
                )
                ORDER BY dt.updated_at DESC
            )
            FROM public.nhom_doc_truoc_tv dt
            LEFT JOIN public.giang_vien gv2 ON gv2.id = dt.giang_vien_id
            WHERE dt.nhom_de_tai_id = n.id
        ),
        '[]'::jsonb
    ) AS ghi_chu_doc_truoc_tv,
    COALESCE(
        JSONB_AGG(
            JSONB_BUILD_OBJECT(
                'luot_id', l.id,
                'mssv', sv.mssv,
                'ho_ten', btrim(sv.ho_dem || ' ' || sv.ten),
                'lop', sv.lop,
                'trang_thai_du_thi', l.trang_thai_du_thi
            )
            ORDER BY sv.ten, sv.ho_dem
        ) FILTER (WHERE l.id IS NOT NULL),
        '[]'::jsonb
    ) AS thanh_vien_nhom,
    COUNT(l.id) AS so_thanh_vien
FROM public.nhom_de_tai n
JOIN public.dot_bao_cao d ON d.id = n.dot_id
LEFT JOIN public.tieu_ban tb ON tb.id = n.tieu_ban_id
LEFT JOIN public.giang_vien gv ON gv.id = n.gvhd_id
LEFT JOIN public.luot_bao_cao l ON l.nhom_de_tai_id = n.id
LEFT JOIN public.sinh_vien sv ON sv.mssv = l.sinh_vien_mssv
GROUP BY n.id, d.id, tb.id, gv.id;

-- 7.4. Tien do 6 buoc cua tung dot bao cao (kem thong tin nhom & Drive)
CREATE OR REPLACE VIEW public.v_tien_do_dot AS
SELECT
    d.id AS dot_id,
    d.ten_dot,
    d.hoc_phan,
    d.loai_dot,
    d.thang,
    d.nam,
    d.trang_thai,
    COUNT(DISTINCT n.id) AS so_nhom_de_tai,
    COUNT(DISTINCT n.id) FILTER (WHERE btrim(COALESCE(n.link_drive_thu_muc, '')) <> '') AS so_nhom_co_drive,
    COUNT(DISTINCT n.id) FILTER (WHERE n.tieu_ban_id IS NULL) AS so_nhom_chua_gan_tb,
    COUNT(DISTINCT l.id) AS tong_sv,
    COUNT(DISTINCT tb.id) AS so_tieu_ban,
    COUNT(DISTINCT tv.id) AS so_thanh_vien_hd,
    COUNT(DISTINCT l.id) FILTER (WHERE l.trang_thai_du_thi = 'binh_thuong') AS sv_binh_thuong,
    COUNT(DISTINCT l.id) FILTER (WHERE l.trang_thai_du_thi = 'binh_thuong' AND l.ket_qua <> 'chua_co') AS sv_binh_thuong_da_cham,
    COUNT(DISTINCT l.id) FILTER (WHERE l.trang_thai_du_thi = 'dac_cach') AS sv_dac_cach,
    COUNT(DISTINCT l.id) FILTER (
        WHERE l.trang_thai_du_thi = 'dac_cach'
          AND btrim(COALESCE(l.dac_cach_so_qd, '')) <> ''
          AND l.dac_cach_diem_quy_doi IS NOT NULL
    ) AS sv_dac_cach_hop_le,
    COUNT(DISTINCT l.id) FILTER (
        WHERE l.chenh_lech_hd > COALESCE((d.snapshot_cai_dat_json ->> 'nguong_canh_bao_lech_hd')::numeric, 2.0)
    ) AS sv_canh_bao_lech_hd,
    -- Co hoan thanh tung buoc
    (COUNT(DISTINCT l.id) >= 1) AS b1_danh_sach_ok,
    (
        COUNT(DISTINCT tv.id) >= 1
        AND (
            COUNT(DISTINCT tb.id) < 2
            OR COUNT(DISTINCT l.id) FILTER (WHERE l.trang_thai_du_thi = 'binh_thuong' AND l.tieu_ban_id IS NULL) = 0
        )
    ) AS b2_hoi_dong_ok,
    (
        COUNT(DISTINCT l.id) FILTER (WHERE l.trang_thai_du_thi = 'binh_thuong' AND l.ket_qua = 'chua_co') = 0
        AND COUNT(DISTINCT l.id) >= 1
    ) AS b3_cham_diem_ok,
    (
        COUNT(DISTINCT l.id) FILTER (
            WHERE l.trang_thai_du_thi = 'dac_cach'
              AND (btrim(COALESCE(l.dac_cach_so_qd, '')) = '' OR l.dac_cach_diem_quy_doi IS NULL)
        ) = 0
    ) AS b4_dac_cach_ok,
    (
        btrim(COALESCE(d.so_qd_hoi_dong, '')) <> ''
        AND d.ngay_qd_hoi_dong IS NOT NULL
        AND btrim(COALESCE(d.so_qd_cong_nhan, '')) <> ''
        AND d.ngay_qd_cong_nhan IS NOT NULL
    ) AS b5_quyet_dinh_ok,
    (d.trang_thai = 'da_khoa') AS b6_khoa_dot_ok
FROM public.dot_bao_cao d
LEFT JOIN public.nhom_de_tai n ON n.dot_id = d.id
LEFT JOIN public.luot_bao_cao l ON l.dot_id = d.id
LEFT JOIN public.tieu_ban tb ON tb.dot_id = d.id
LEFT JOIN public.thanh_vien_hoi_dong tv ON tv.tieu_ban_id = tb.id
GROUP BY d.id;

-- 7.5. Thong ke tong hop theo khoa hoc & hoc phan (Funnel / Sankey Dashboard)
CREATE OR REPLACE VIEW public.v_thong_ke_khoa_hoc AS
SELECT
    khoa_hoc,
    hoc_phan,
    COUNT(*) AS tong_sv,
    COUNT(*) FILTER (WHERE trang_thai_hp = 'dat') AS so_dat,
    COUNT(*) FILTER (WHERE trang_thai_hp = 'dang_lam') AS so_dang_lam,
    COUNT(*) FILTER (WHERE trang_thai_hp = 'cho_lam_lai') AS so_cho_lam_lai,
    COUNT(*) FILTER (WHERE trang_thai_hp = 'chua_lam') AS so_chua_lam
FROM public.v_trang_thai_sinh_vien
GROUP BY khoa_hoc, hoc_phan;

-- 7.6. Thong ke thu lao giang vien theo tung dot
CREATE OR REPLACE VIEW public.v_thong_ke_thu_lao_gv AS
WITH hd_counts AS (
    SELECT
        tb.dot_id,
        tv.giang_vien_id,
        COUNT(*) FILTER (WHERE tv.vai_tro = 'truong_tieu_ban') AS so_tb_truong_tb,
        COUNT(*) FILTER (WHERE tv.vai_tro = 'thu_ky') AS so_tb_thu_ky,
        COUNT(*) FILTER (WHERE tv.vai_tro = 'thanh_vien') AS so_tb_thanh_vien,
        COUNT(*) FILTER (WHERE tv.vai_tro = 'phan_bien') AS so_tb_phan_bien
    FROM public.thanh_vien_hoi_dong tv
    JOIN public.tieu_ban tb ON tb.id = tv.tieu_ban_id
    GROUP BY tb.dot_id, tv.giang_vien_id
),
hd_sv AS (
    SELECT
        dot_id,
        gvhd_id AS giang_vien_id,
        COUNT(*) FILTER (WHERE trang_thai_du_thi <> 'hoan_rut') AS so_sv_huong_dan
    FROM public.luot_bao_cao
    WHERE gvhd_id IS NOT NULL
    GROUP BY dot_id, gvhd_id
)
SELECT
    COALESCE(hc.dot_id, hs.dot_id) AS dot_id,
    d.hoc_phan,
    d.ten_dot,
    gv.id AS giang_vien_id,
    gv.ma_gv,
    gv.hoc_vi,
    gv.ho_ten,
    COALESCE(hs.so_sv_huong_dan, 0) AS so_sv_huong_dan,
    COALESCE(hc.so_tb_truong_tb, 0) AS so_tb_truong_tb,
    COALESCE(hc.so_tb_thu_ky, 0) AS so_tb_thu_ky,
    COALESCE(hc.so_tb_thanh_vien, 0) AS so_tb_thanh_vien,
    COALESCE(hc.so_tb_phan_bien, 0) AS so_tb_phan_bien
FROM hd_counts hc
FULL OUTER JOIN hd_sv hs
  ON hs.dot_id = hc.dot_id AND hs.giang_vien_id = hc.giang_vien_id
JOIN public.dot_bao_cao d ON d.id = COALESCE(hc.dot_id, hs.dot_id)
JOIN public.giang_vien gv ON gv.id = COALESCE(hc.giang_vien_id, hs.giang_vien_id);

-- -----------------------------------------------------------------------------
-- 8. RPC FUNCTIONS (QR GRADING & SIMILAR TOPIC SEARCH)
-- -----------------------------------------------------------------------------

-- 8.1. Tao phien cham QR (hash PIN bang pgcrypto)
CREATE OR REPLACE FUNCTION public.fn_create_qr_session(
    p_tieu_ban_id UUID,
    p_pin TEXT,
    p_valid_minutes INTEGER DEFAULT 240
)
RETURNS TABLE(session_id UUID, token TEXT, expires_at TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_role public.app_role := public.current_app_role();
    v_dot_status public.trang_thai_dot_type;
    v_token TEXT;
    v_expires TIMESTAMPTZ;
    v_id UUID;
BEGIN
    IF v_role NOT IN ('admin', 'editor') THEN
        RAISE EXCEPTION 'Ban khong co quyen tao phien cham QR.';
    END IF;

    SELECT d.trang_thai INTO v_dot_status
    FROM public.tieu_ban tb
    JOIN public.dot_bao_cao d ON d.id = tb.dot_id
    WHERE tb.id = p_tieu_ban_id;

    IF v_dot_status IS NULL THEN
        RAISE EXCEPTION 'Khong tim thay tieu ban.';
    END IF;
    IF v_dot_status = 'da_khoa' THEN
        RAISE EXCEPTION 'Dot bao cao da khoa.';
    END IF;

    v_token := encode(gen_random_bytes(16), 'hex');
    v_expires := now() + make_interval(mins => GREATEST(p_valid_minutes, 15));

    UPDATE public.qr_grading_sessions
    SET is_active = false
    WHERE tieu_ban_id = p_tieu_ban_id AND is_active = true;

    INSERT INTO public.qr_grading_sessions (tieu_ban_id, token, pin_hash, expires_at, created_by)
    VALUES (p_tieu_ban_id, v_token, crypt(p_pin, gen_salt('bf')), v_expires, auth.uid())
    RETURNING id INTO v_id;

    RETURN QUERY SELECT v_id, v_token, v_expires;
END;
$$;

-- 8.2. Nop diem tu dien thoai qua QR + PIN (khong can tai khoan Supabase)
CREATE OR REPLACE FUNCTION public.fn_submit_qr_grade(
    p_token TEXT,
    p_pin TEXT,
    p_thanh_vien_id UUID,
    p_luot_id UUID,
    p_diem NUMERIC(4,2),
    p_chi_tiet_rubric_json JSONB DEFAULT NULL,
    p_nhan_xet TEXT DEFAULT NULL
)
RETURNS public.diem_thanh_vien_hd
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_session public.qr_grading_sessions%ROWTYPE;
    v_dot_status public.trang_thai_dot_type;
    v_dot_id UUID;
    v_luot_tb UUID;
    v_result public.diem_thanh_vien_hd;
BEGIN
    SELECT * INTO v_session
    FROM public.qr_grading_sessions
    WHERE token = p_token AND is_active = true AND expires_at > now();

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Phien cham QR khong hop le hoac da het han.';
    END IF;

    IF v_session.pin_hash <> crypt(p_pin, v_session.pin_hash) THEN
        RAISE EXCEPTION 'Ma PIN khong chinh xac.';
    END IF;

    SELECT tb.dot_id INTO v_dot_id
    FROM public.thanh_vien_hoi_dong tv
    JOIN public.tieu_ban tb ON tb.id = tv.tieu_ban_id
    WHERE tv.id = p_thanh_vien_id AND tv.tieu_ban_id = v_session.tieu_ban_id;

    IF v_dot_id IS NULL THEN
        RAISE EXCEPTION 'Thanh vien hoi dong khong thuoc tieu ban nay.';
    END IF;

    SELECT tieu_ban_id INTO v_luot_tb FROM public.luot_bao_cao WHERE id = p_luot_id;
    IF v_luot_tb IS DISTINCT FROM v_session.tieu_ban_id THEN
        RAISE EXCEPTION 'Sinh vien khong thuoc tieu ban cua phien QR nay.';
    END IF;

    SELECT trang_thai INTO v_dot_status FROM public.dot_bao_cao WHERE id = v_dot_id;
    IF v_dot_status = 'da_khoa' THEN
        RAISE EXCEPTION 'Dot bao cao da khoa.';
    END IF;

    INSERT INTO public.diem_thanh_vien_hd (
        luot_id, thanh_vien_id, diem, chi_tiet_rubric_json, nhan_xet, nguon_nhap
    ) VALUES (
        p_luot_id, p_thanh_vien_id, p_diem, p_chi_tiet_rubric_json, p_nhan_xet, 'qr_mobile'
    )
    ON CONFLICT (luot_id, thanh_vien_id) DO UPDATE SET
        diem = EXCLUDED.diem,
        chi_tiet_rubric_json = EXCLUDED.chi_tiet_rubric_json,
        nhan_xet = EXCLUDED.nhan_xet,
        nguon_nhap = 'qr_mobile',
        updated_at = now()
    RETURNING * INTO v_result;

    RETURN v_result;
END;
$$;

-- 8.3. Tim de tai gan giong bang pgvector tren nhom_de_tai (khong trung lap theo SV)
CREATE OR REPLACE FUNCTION public.fn_find_similar_topics(
    p_embedding vector(1536),
    p_hoc_phan public.hoc_phan_type DEFAULT NULL,
    p_limit INTEGER DEFAULT 5
)
RETURNS TABLE (
    nhom_de_tai_id UUID,
    ma_nhom TEXT,
    ten_de_tai TEXT,
    ten_dot TEXT,
    nam SMALLINT,
    similarity FLOAT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        n.id AS nhom_de_tai_id,
        n.ma_nhom,
        n.ten_de_tai,
        d.ten_dot,
        d.nam,
        1 - (n.ten_de_tai_embedding <=> p_embedding) AS similarity
    FROM public.nhom_de_tai n
    JOIN public.dot_bao_cao d ON d.id = n.dot_id
    WHERE n.ten_de_tai_embedding IS NOT NULL
      AND (p_hoc_phan IS NULL OR d.hoc_phan = p_hoc_phan)
    ORDER BY n.ten_de_tai_embedding <=> p_embedding
    LIMIT LEAST(GREATEST(p_limit, 1), 20);
$$;

-- -----------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cai_dat ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sinh_vien ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.giang_vien ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.don_vi_thuc_tap ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rubric ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_bao_cao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tieu_ban ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.thanh_vien_hoi_dong ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nhom_de_tai ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.luot_bao_cao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diem_thanh_vien_hd ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qr_grading_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doc_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dang_ky_nguyen_vong ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nhom_doc_truoc_tv ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY profiles_select ON public.profiles FOR SELECT
    USING (id = auth.uid() OR public.current_app_role() IN ('admin', 'editor'));
CREATE POLICY profiles_admin_all ON public.profiles FOR ALL
    USING (public.current_app_role() = 'admin')
    WITH CHECK (public.current_app_role() = 'admin');

-- Cai dat
CREATE POLICY cai_dat_select ON public.cai_dat FOR SELECT
    USING (auth.uid() IS NOT NULL);
CREATE POLICY cai_dat_admin_update ON public.cai_dat FOR UPDATE
    USING (public.current_app_role() = 'admin')
    WITH CHECK (public.current_app_role() = 'admin');

-- Audit logs (append-only via triggers, chi admin doc)
CREATE POLICY audit_logs_admin_read ON public.audit_logs FOR SELECT
    USING (public.current_app_role() = 'admin');

-- Sinh vien
CREATE POLICY sv_select ON public.sinh_vien FOR SELECT
    USING (
        public.current_app_role() IN ('admin', 'editor')
        OR (public.current_app_role() = 'student' AND mssv = public.current_sinh_vien_mssv())
        OR (public.current_app_role() = 'lecturer' AND EXISTS (
            SELECT 1 FROM public.luot_bao_cao l
            LEFT JOIN public.thanh_vien_hoi_dong tv ON tv.tieu_ban_id = l.tieu_ban_id
            WHERE l.sinh_vien_mssv = sinh_vien.mssv
              AND (l.gvhd_id = public.current_giang_vien_id() OR tv.giang_vien_id = public.current_giang_vien_id())
        ))
    );
CREATE POLICY sv_staff_write ON public.sinh_vien FOR ALL
    USING (public.current_app_role() IN ('admin', 'editor'))
    WITH CHECK (public.current_app_role() IN ('admin', 'editor'));

-- Giang vien
CREATE POLICY gv_select ON public.giang_vien FOR SELECT
    USING (
        public.current_app_role() IN ('admin', 'editor', 'lecturer')
        OR (public.current_app_role() = 'student' AND dang_hoat_dong = true)
    );
CREATE POLICY gv_staff_write ON public.giang_vien FOR ALL
    USING (public.current_app_role() IN ('admin', 'editor'))
    WITH CHECK (public.current_app_role() IN ('admin', 'editor'));

-- Don vi thuc tap
CREATE POLICY dvtt_select ON public.don_vi_thuc_tap FOR SELECT
    USING (
        public.current_app_role() IN ('admin', 'editor', 'lecturer')
        OR (public.current_app_role() = 'student' AND dang_hoat_dong = true)
    );
CREATE POLICY dvtt_staff_write ON public.don_vi_thuc_tap FOR ALL
    USING (public.current_app_role() IN ('admin', 'editor'))
    WITH CHECK (public.current_app_role() IN ('admin', 'editor'));

-- Rubric
CREATE POLICY rubric_select ON public.rubric FOR SELECT
    USING (public.current_app_role() IN ('admin', 'editor', 'lecturer'));
CREATE POLICY rubric_admin_write ON public.rubric FOR ALL
    USING (public.current_app_role() = 'admin')
    WITH CHECK (public.current_app_role() = 'admin');

-- Dot bao cao
CREATE POLICY dot_select ON public.dot_bao_cao FOR SELECT
    USING (
        public.current_app_role() IN ('admin', 'editor', 'lecturer')
        OR (public.current_app_role() = 'student' AND EXISTS (
            SELECT 1 FROM public.luot_bao_cao l
            WHERE l.dot_id = dot_bao_cao.id AND l.sinh_vien_mssv = public.current_sinh_vien_mssv()
        ))
    );
CREATE POLICY dot_staff_write ON public.dot_bao_cao FOR ALL
    USING (
        public.current_app_role() IN ('admin', 'editor')
        OR public.is_batch_chair(dot_bao_cao.id)
    )
    WITH CHECK (
        public.current_app_role() IN ('admin', 'editor')
        OR public.is_batch_chair(dot_bao_cao.id)
    );

-- Tieu ban
CREATE POLICY tb_select ON public.tieu_ban FOR SELECT
    USING (
        public.current_app_role() IN ('admin', 'editor', 'lecturer')
        OR (public.current_app_role() = 'student' AND EXISTS (
            SELECT 1 FROM public.luot_bao_cao l
            WHERE l.tieu_ban_id = tieu_ban.id AND l.sinh_vien_mssv = public.current_sinh_vien_mssv()
        ))
    );
CREATE POLICY tb_staff_write ON public.tieu_ban FOR ALL
    USING (
        public.current_app_role() IN ('admin', 'editor')
        OR public.is_batch_chair(tieu_ban.dot_id)
    )
    WITH CHECK (
        public.current_app_role() IN ('admin', 'editor')
        OR public.is_batch_chair(tieu_ban.dot_id)
    );

-- Thanh vien hoi dong
CREATE POLICY tv_hd_select ON public.thanh_vien_hoi_dong FOR SELECT
    USING (
        public.current_app_role() IN ('admin', 'editor', 'lecturer')
        OR (public.current_app_role() = 'student' AND EXISTS (
            SELECT 1 FROM public.luot_bao_cao l
            WHERE l.tieu_ban_id = thanh_vien_hoi_dong.tieu_ban_id
              AND l.sinh_vien_mssv = public.current_sinh_vien_mssv()
        ))
    );
CREATE POLICY tv_hd_staff_write ON public.thanh_vien_hoi_dong FOR ALL
    USING (
        public.current_app_role() IN ('admin', 'editor')
        OR EXISTS (
            SELECT 1 FROM public.tieu_ban tb
            WHERE tb.id = thanh_vien_hoi_dong.tieu_ban_id
              AND public.is_batch_chair(tb.dot_id)
        )
    )
    WITH CHECK (
        public.current_app_role() IN ('admin', 'editor')
        OR EXISTS (
            SELECT 1 FROM public.tieu_ban tb
            WHERE tb.id = thanh_vien_hoi_dong.tieu_ban_id
              AND public.is_batch_chair(tb.dot_id)
        )
    );

-- Nhom de tai
CREATE POLICY nhom_select ON public.nhom_de_tai FOR SELECT
    USING (
        public.current_app_role() IN ('admin', 'editor')
        OR public.is_batch_chair(nhom_de_tai.dot_id)
        OR (public.current_app_role() = 'student' AND EXISTS (
            SELECT 1 FROM public.luot_bao_cao l
            WHERE l.nhom_de_tai_id = nhom_de_tai.id
              AND l.sinh_vien_mssv = public.current_sinh_vien_mssv()
        ))
        OR (public.current_app_role() = 'lecturer' AND (
            gvhd_id = public.current_giang_vien_id()
            OR EXISTS (
                SELECT 1 FROM public.thanh_vien_hoi_dong tv
                WHERE tv.tieu_ban_id = nhom_de_tai.tieu_ban_id
                  AND tv.giang_vien_id = public.current_giang_vien_id()
            )
        ))
    );
CREATE POLICY nhom_staff_write ON public.nhom_de_tai FOR ALL
    USING (
        public.current_app_role() IN ('admin', 'editor')
        OR public.is_batch_chair(nhom_de_tai.dot_id)
    )
    WITH CHECK (
        public.current_app_role() IN ('admin', 'editor')
        OR public.is_batch_chair(nhom_de_tai.dot_id)
    );

-- Nhom doc truoc tung thanh vien (v1.2: khong ghi de nhau)
CREATE POLICY nhom_doc_truoc_select ON public.nhom_doc_truoc_tv FOR SELECT
    USING (
        public.current_app_role() IN ('admin', 'editor')
        OR EXISTS (
            SELECT 1 FROM public.nhom_de_tai n
            WHERE n.id = nhom_doc_truoc_tv.nhom_de_tai_id
              AND (
                  public.is_batch_chair(n.dot_id)
                  OR EXISTS (
                      SELECT 1 FROM public.thanh_vien_hoi_dong tv
                      WHERE tv.tieu_ban_id = n.tieu_ban_id
                        AND tv.giang_vien_id = public.current_giang_vien_id()
                  )
              )
        )
    );
CREATE POLICY nhom_doc_truoc_lecturer_write ON public.nhom_doc_truoc_tv FOR ALL
    USING (
        public.current_app_role() = 'lecturer'
        AND giang_vien_id = public.current_giang_vien_id()
    )
    WITH CHECK (
        public.current_app_role() = 'lecturer'
        AND giang_vien_id = public.current_giang_vien_id()
        AND EXISTS (
            SELECT 1 FROM public.nhom_de_tai n
            WHERE n.id = nhom_doc_truoc_tv.nhom_de_tai_id
              AND (
                  public.is_batch_chair(n.dot_id)
                  OR EXISTS (
                      SELECT 1 FROM public.thanh_vien_hoi_dong tv
                      WHERE tv.tieu_ban_id = n.tieu_ban_id
                        AND tv.giang_vien_id = public.current_giang_vien_id()
                  )
              )
        )
    );

-- Luot bao cao
CREATE POLICY luot_select ON public.luot_bao_cao FOR SELECT
    USING (
        public.current_app_role() IN ('admin', 'editor')
        OR public.is_batch_chair(luot_bao_cao.dot_id)
        OR (public.current_app_role() = 'student' AND sinh_vien_mssv = public.current_sinh_vien_mssv())
        OR (public.current_app_role() = 'lecturer' AND (
            gvhd_id = public.current_giang_vien_id()
            OR EXISTS (
                SELECT 1 FROM public.thanh_vien_hoi_dong tv
                WHERE tv.tieu_ban_id = luot_bao_cao.tieu_ban_id
                  AND tv.giang_vien_id = public.current_giang_vien_id()
            )
        ))
    );
CREATE POLICY luot_staff_write ON public.luot_bao_cao FOR ALL
    USING (
        public.current_app_role() IN ('admin', 'editor')
        OR public.is_batch_chair(luot_bao_cao.dot_id)
    )
    WITH CHECK (
        public.current_app_role() IN ('admin', 'editor')
        OR public.is_batch_chair(luot_bao_cao.dot_id)
    );

-- Diem thanh vien hoi dong
CREATE POLICY diem_tv_select ON public.diem_thanh_vien_hd FOR SELECT
    USING (
        public.current_app_role() IN ('admin', 'editor')
        OR EXISTS (
            SELECT 1 FROM public.luot_bao_cao l
            WHERE l.id = diem_thanh_vien_hd.luot_id
              AND public.is_batch_chair(l.dot_id)
        )
        OR (public.current_app_role() = 'lecturer' AND EXISTS (
            SELECT 1 FROM public.thanh_vien_hoi_dong tv
            WHERE tv.id = diem_thanh_vien_hd.thanh_vien_id
              AND tv.giang_vien_id = public.current_giang_vien_id()
        ))
    );
CREATE POLICY diem_tv_staff_write ON public.diem_thanh_vien_hd FOR ALL
    USING (
        public.current_app_role() IN ('admin', 'editor')
        OR EXISTS (
            SELECT 1 FROM public.luot_bao_cao l
            WHERE l.id = diem_thanh_vien_hd.luot_id
              AND public.is_batch_chair(l.dot_id)
        )
    )
    WITH CHECK (
        public.current_app_role() IN ('admin', 'editor')
        OR EXISTS (
            SELECT 1 FROM public.luot_bao_cao l
            WHERE l.id = diem_thanh_vien_hd.luot_id
              AND public.is_batch_chair(l.dot_id)
        )
    );
CREATE POLICY diem_tv_lecturer_write ON public.diem_thanh_vien_hd FOR ALL
    USING (
        public.current_app_role() = 'lecturer' AND EXISTS (
            SELECT 1 FROM public.thanh_vien_hoi_dong tv
            WHERE tv.id = diem_thanh_vien_hd.thanh_vien_id
              AND tv.giang_vien_id = public.current_giang_vien_id()
        )
    )
    WITH CHECK (
        public.current_app_role() = 'lecturer' AND EXISTS (
            SELECT 1 FROM public.thanh_vien_hoi_dong tv
            WHERE tv.id = diem_thanh_vien_hd.thanh_vien_id
              AND tv.giang_vien_id = public.current_giang_vien_id()
        )
    );

-- QR grading sessions (chi admin/editor quan ly)
CREATE POLICY qr_staff_all ON public.qr_grading_sessions FOR ALL
    USING (public.current_app_role() IN ('admin', 'editor'))
    WITH CHECK (public.current_app_role() IN ('admin', 'editor'));

-- Doc templates
CREATE POLICY templates_select ON public.doc_templates FOR SELECT
    USING (public.current_app_role() IN ('admin', 'editor'));
CREATE POLICY templates_admin_write ON public.doc_templates FOR ALL
    USING (public.current_app_role() IN ('admin', 'editor'))
    WITH CHECK (public.current_app_role() IN ('admin', 'editor'));

-- Dang ky nguyen vong (GD3)
CREATE POLICY dk_nv_select ON public.dang_ky_nguyen_vong FOR SELECT
    USING (
        public.current_app_role() IN ('admin', 'editor')
        OR (public.current_app_role() = 'student' AND sinh_vien_mssv = public.current_sinh_vien_mssv())
        OR (public.current_app_role() = 'lecturer' AND (
            gvhd_nv1_id = public.current_giang_vien_id()
            OR gvhd_nv2_id = public.current_giang_vien_id()
            OR gvhd_duoc_phan_id = public.current_giang_vien_id()
        ))
    );
CREATE POLICY dk_nv_student_insert ON public.dang_ky_nguyen_vong FOR INSERT
    WITH CHECK (
        public.current_app_role() = 'student'
        AND sinh_vien_mssv = public.current_sinh_vien_mssv()
        AND trang_thai = 'cho_duyet'
    );
CREATE POLICY dk_nv_student_update ON public.dang_ky_nguyen_vong FOR UPDATE
    USING (
        public.current_app_role() = 'student'
        AND sinh_vien_mssv = public.current_sinh_vien_mssv()
        AND trang_thai = 'cho_duyet'
    )
    WITH CHECK (
        public.current_app_role() = 'student'
        AND sinh_vien_mssv = public.current_sinh_vien_mssv()
        AND trang_thai = 'cho_duyet'
    );
CREATE POLICY dk_nv_staff_all ON public.dang_ky_nguyen_vong FOR ALL
    USING (public.current_app_role() IN ('admin', 'editor'))
    WITH CHECK (public.current_app_role() IN ('admin', 'editor'));

-- -----------------------------------------------------------------------------
-- 10. REALTIME PUBLICATION
-- -----------------------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE
            public.diem_thanh_vien_hd,
            public.luot_bao_cao,
            public.nhom_de_tai,
            public.nhom_doc_truoc_tv,
            public.tieu_ban,
            public.thanh_vien_hoi_dong;
    END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 11. STORAGE BUCKETS (Tao thu cong trong Dashboard hoac chay voi quyen storage)
-- -----------------------------------------------------------------------------
-- INSERT INTO storage.buckets (id, name, public) VALUES
--     ('doc-templates', 'doc-templates', false),
--     ('student-submissions', 'student-submissions', false),
--     ('system-backups', 'system-backups', false)
-- ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 12. SEED DEFAULT SETTINGS (Singleton)
-- -----------------------------------------------------------------------------
INSERT INTO public.cai_dat (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;
