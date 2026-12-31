export type AppRole = "admin" | "editor" | "lecturer" | "student";
export type HocPhan = "TT" | "TN";
export type LoaiDot = "chinh_thuc" | "lan_2" | "bo_sung";
export type TrangThaiDot = "nhap" | "dang_thuc_hien" | "hoan_tat" | "da_khoa";
export type VaiTroHD = "truong_tieu_ban" | "thu_ky" | "thanh_vien" | "phan_bien";
export type HinhThucDeTai = "ca_nhan" | "nhom";
export type TrangThaiDuThi = "binh_thuong" | "vang" | "hoan_rut" | "dac_cach";
export type KetQua = "chua_co" | "dat" | "khong_dat";
export type LoaiDonViTT = "lab_khoa" | "doanh_nghiep";
export type CheDoDacCachQD = "chung_co_ghi_chu" | "tach_muc_rieng" | "chi_qd_cong_nhan";
export type CheDoTienQuyet = "canh_bao" | "chan_cung" | "khong_kiem_tra";
export type TrangThaiHocPhanSV = "chua_lam" | "dang_lam" | "cho_lam_lai" | "dat";

export interface SinhVien {
  mssv: string;
  ho_dem: string;
  ten: string;
  lop: string;
  khoa_hoc: string;
  email: string;
  sdt: string;
  ghi_chu?: string;
}

export interface GiangVien {
  id: string;
  ma_gv: string;
  hoc_vi: string;
  ho_ten: string;
  chuc_vu: string;
  don_vi: string;
  email: string;
  sdt?: string;
  han_muc_sv: number;
  co_the_lam_truong_tb: boolean;
  co_the_lam_thu_ky: boolean;
  dang_hoat_dong: boolean;
}

export interface DonViThucTap {
  id: string;
  ten_don_vi: string;
  loai: LoaiDonViTT;
  dia_chi: string;
  nguoi_huong_dan_ngoai?: string;
  email_lien_he?: string;
  chi_tieu_lab?: number;
  dang_hoat_dong: boolean;
}

export interface RubricCriterion {
  id: string;
  ma_clo: string;
  ten_tieu_chi: string;
  mo_ta: string;
  trong_so: number; // tong = 100
}

export interface Rubric {
  id: string;
  hoc_phan: HocPhan;
  ap_dung_cho: "gvhd" | "hoi_dong";
  phien_ban: string;
  ten_rubric: string;
  tieu_chi: RubricCriterion[];
  dang_su_dung: boolean;
}

export interface TheThucQD {
  co_quan_chu_quan: string;
  ten_truong: string;
  ten_khoa: string;
  dia_danh: string;
  chuc_vu_nguoi_ky: string;
  ho_ten_nguoi_ky: string;
  can_cu_mac_dinh: string[];
}

export interface DinhMucThuLao {
  huong_dan_tt: number;
  huong_dan_tn: number;
  truong_tieu_ban: number;
  thu_ky: number;
  thanh_vien: number;
  phan_bien: number;
}

export type CurrentUser =
  | { mode: "admin" }
  | { mode: "lecturer"; giang_vien_id: string };

export interface AuthUser {
  id: string;
  email: string;
  role: "admin" | "lecturer";
  giang_vien_id: string | null;
  full_name: string;
  must_change_password: boolean;
}

export interface UserAccountSummary {
  giang_vien_id: string | null;
  email: string;
  role: "admin" | "lecturer";
  is_active: boolean;
  must_change_password: boolean;
  last_login_at: string | null;
}

export type PermissionRoleKey =
  | "truong_hoi_dong"
  | "truong_tieu_ban"
  | "thu_ky"
  | "thanh_vien";

export interface RolePermissionSet {
  xuat_file_diem: boolean;
  xuat_quyet_dinh: boolean;
  nhap_ho_diem_tb: boolean;
  quan_ly_dot: boolean;
  khoa_dot: boolean;
}

export type PermissionMatrix = Record<PermissionRoleKey, RolePermissionSet>;

export interface NhomDocTruocTV {
  id: string;
  nhom_de_tai_id: string;
  giang_vien_id: string;
  da_doc: boolean;
  ghi_chu: string;
  updated_at: string;
}

export interface CaiDat {
  tt_trong_so_gvhd: number;
  tt_trong_so_hd: number;
  tn_trong_so_gvhd: number;
  tn_trong_so_hd: number;
  ma_mon_tt: string;
  ma_mon_tn: string;
  diem_dat: number;
  bat_diem_liet_thanh_phan: boolean;
  nguong_diem_liet_gvhd: number;
  nguong_diem_liet_hd: number;
  nguong_canh_bao_lech_hd: number;
  dac_cach_hien_trong_qd_hd: CheDoDacCachQD;
  kiem_tra_tien_quyet_tt_truoc_tn: CheDoTienQuyet;
  phan_quyen: PermissionMatrix;
  the_thuc_qd: TheThucQD;
  dinh_muc_thu_lao: DinhMucThuLao;
  email_domain_cho_phep: string;
}

export interface SnapshotCaiDat {
  diem_dat: number;
  bat_diem_liet_thanh_phan: boolean;
  nguong_diem_liet_gvhd: number;
  nguong_diem_liet_hd: number;
  nguong_canh_bao_lech_hd: number;
  dac_cach_hien_trong_qd_hd: CheDoDacCachQD;
  kiem_tra_tien_quyet_tt_truoc_tn: CheDoTienQuyet;
  the_thuc_qd: TheThucQD;
}

export interface CauHinhPhanTuDong {
  so_thanh_vien_moi_tb: number;
  giu_gv_da_gan: boolean;
  tranh_gvhd_cham_nhom_minh: boolean;
  gom_theo_tu_khoa: boolean;
}

export interface DotBaoCao {
  id: string;
  hoc_phan: HocPhan;
  loai_dot: LoaiDot;
  ten_dot: string;
  thang: number;
  nam: number;
  ma_mon: string;
  trong_so_gvhd: number;
  trong_so_hd: number;
  rubric_gvhd_id?: string;
  rubric_hd_id?: string;
  truong_hoi_dong_id?: string;
  link_drive_dot?: string;
  cau_hinh_phan_tu_dong: CauHinhPhanTuDong;
  so_qd_phan_cong?: string;
  ngay_qd_phan_cong?: string;
  so_qd_hoi_dong?: string;
  ngay_qd_hoi_dong?: string;
  so_qd_cong_nhan?: string;
  ngay_qd_cong_nhan?: string;
  so_to_trinh_dac_cach?: string;
  ngay_to_trinh?: string;
  snapshot_cai_dat: SnapshotCaiDat;
  trang_thai: TrangThaiDot;
  locked_at?: string;
  locked_by?: string;
  ly_do_mo_khoa?: string;
  ghi_chu?: string;
}

export interface TieuBan {
  id: string;
  dot_id: string;
  ten_tieu_ban: string;
  ngay_bao_ve?: string;
  gio_bat_dau?: string;
  gio_ket_thuc?: string;
  phong?: string;
  thu_tu: number;
}

export interface ThanhVienHoiDong {
  id: string;
  tieu_ban_id: string;
  giang_vien_id: string;
  vai_tro: VaiTroHD;
  snapshot_hoc_vi: string;
  snapshot_ho_ten: string;
  snapshot_chuc_vu: string;
  thu_tu: number;
}

export interface NhomDeTai {
  id: string;
  dot_id: string;
  ma_nhom: string;
  hinh_thuc: HinhThucDeTai;
  ten_de_tai: string;
  gvhd_id?: string;
  tieu_ban_id?: string;
  thu_tu_bao_ve?: number;
  link_drive_thu_muc?: string;
  link_san_pham?: string;
  tu_khoa: string[];
  ghi_chu_doc_truoc?: string;
  da_doc_boi_hd?: boolean;
  ghi_chu?: string;
}

export interface LuotBaoCao {
  id: string;
  dot_id: string;
  sinh_vien_mssv: string;
  nhom_de_tai_id?: string;
  tieu_ban_id?: string;
  lan_thu: number;
  gvhd_id?: string;
  ten_de_tai: string;
  don_vi_thuc_tap_id?: string;
  trang_thai_du_thi: TrangThaiDuThi;
  diem_gvhd: number | null;
  chi_tiet_rubric_gvhd?: Record<string, number>;
  diem_hd_nhap_tay: number | null;
  dac_cach_loai?: string;
  dac_cach_so_qd?: string;
  dac_cach_diem_quy_doi: number | null;
  noi_dung_hoi_dap?: string;
  ghi_chu?: string;
}

export interface DiemThanhVienHD {
  id: string;
  luot_id: string;
  thanh_vien_id: string;
  diem: number;
  chi_tiet_rubric?: Record<string, number>;
  nhan_xet?: string;
  nguon_nhap: "thu_ky" | "qr_mobile" | "rubric_web";
  updated_at: string;
}

export interface AuditLog {
  id: string;
  thoi_gian: string;
  actor: string;
  hanh_dong: string;
  doi_tuong: string;
  dot_id?: string;
  chi_tiet: string;
  ly_do?: string;
}

export interface ComputedLuotScore {
  diem_hd_exact: number | null; // khong lam tron trung gian
  diem_hd_source: "thanh_vien" | "nhap_tay" | "none";
  so_tv_da_cham: number;
  chenh_lech_hd: number | null;
  canh_bao_lech_hd: boolean;
  diem_tong: number | null;
  ket_qua: KetQua;
  ly_do_khong_dat?: string;
  cong_thuc_tooltip: string;
}

export interface BatchProgress {
  dot_id: string;
  tong_sv: number;
  so_nhom: number;
  so_nhom_co_drive: number;
  so_nhom_chua_gan_tb: number;
  so_tieu_ban: number;
  so_thanh_vien_hd: number;
  sv_binh_thuong: number;
  sv_binh_thuong_da_cham: number;
  sv_dac_cach: number;
  sv_dac_cach_hop_le: number;
  sv_vang: number;
  sv_hoan_rut: number;
  sv_dat: number;
  sv_khong_dat: number;
  sv_canh_bao_lech_hd: number;
  b1_ok: boolean;
  b2_ok: boolean;
  b3_ok: boolean;
  b4_ok: boolean;
  b5_ok: boolean;
  b6_ok: boolean;
  so_xung_dot_tb: number;
}

export interface SubcommitteeConflict {
  type: "trung_lich_gv" | "gvhd_cham_nhom_minh";
  tieu_ban_id: string;
  tieu_ban_name: string;
  message: string;
  giang_vien_id?: string;
  nhom_de_tai_id?: string;
}

export interface AppState {
  sinh_viens: SinhVien[];
  giang_viens: GiangVien[];
  don_vi_thuc_taps: DonViThucTap[];
  rubrics: Rubric[];
  dot_bao_caos: DotBaoCao[];
  tieu_bans: TieuBan[];
  thanh_vien_hds: ThanhVienHoiDong[];
  nhom_de_tais: NhomDeTai[];
  luot_bao_caos: LuotBaoCao[];
  diem_thanh_vien_hds: DiemThanhVienHD[];
  nhom_doc_truoc_tvs: NhomDocTruocTV[];
  cai_dat: CaiDat;
  audit_logs: AuditLog[];
}

export const PERMISSION_ROLE_LABEL: Record<PermissionRoleKey, string> = {
  truong_hoi_dong: "Trưởng Hội đồng",
  truong_tieu_ban: "Trưởng tiểu ban",
  thu_ky: "Thư ký",
  thanh_vien: "Thành viên",
};

export const VAI_TRO_HD_LABEL: Record<VaiTroHD, string> = {
  truong_tieu_ban: "Trưởng tiểu ban",
  thu_ky: "Thư ký",
  thanh_vien: "Thành viên",
  phan_bien: "Phản biện",
};

export const TRANG_THAI_DOT_LABEL: Record<TrangThaiDot, string> = {
  nhap: "Nháp",
  dang_thuc_hien: "Đang thực hiện",
  hoan_tat: "Hoàn tất",
  da_khoa: "Đã khóa",
};

export const TRANG_THAI_HP_LABEL: Record<TrangThaiHocPhanSV, string> = {
  chua_lam: "Chưa làm",
  dang_lam: "Đang làm",
  cho_lam_lai: "Chờ làm lại",
  dat: "Đạt",
};

export const TRANG_THAI_DU_THI_LABEL: Record<TrangThaiDuThi, string> = {
  binh_thuong: "Bình thường",
  vang: "Vắng",
  hoan_rut: "Hoãn / Rút",
  dac_cach: "Đặc cách",
};

export function formatGVName(gv?: { hoc_vi?: string; ho_ten: string } | null): string {
  if (!gv) return "—";
  return gv.hoc_vi ? `${gv.hoc_vi}. ${gv.ho_ten}`.replace("..", ".") : gv.ho_ten;
}

export function normalizeVietnamese(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}
