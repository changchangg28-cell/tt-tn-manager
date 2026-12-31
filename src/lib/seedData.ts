import { AppState } from "@/types";
import { DEFAULT_PERMISSION_MATRIX } from "./permissions";

function makeRubricDetail(base: number): Record<string, number> {
  const clamp = (v: number) => Math.max(0, Math.min(10, Math.round(v * 2) / 2));
  return {
    c1: clamp(base - 0.1),
    c2: clamp(base - 0.2),
    c3: clamp(base + 0.3),
    c4: clamp(base - 0.4),
    c5: clamp(base + 0.1),
  };
}

export const initialSeedState: AppState = {
  cai_dat: {
    tt_trong_so_gvhd: 20,
    tt_trong_so_hd: 80,
    tn_trong_so_gvhd: 20,
    tn_trong_so_hd: 80,
    ma_mon_tt: "IT491",
    ma_mon_tn: "IT499",
    diem_dat: 5.0,
    bat_diem_liet_thanh_phan: false,
    nguong_diem_liet_gvhd: 5.0,
    nguong_diem_liet_hd: 5.0,
    nguong_canh_bao_lech_hd: 2.0,
    dac_cach_hien_trong_qd_hd: "chung_co_ghi_chu",
    kiem_tra_tien_quyet_tt_truoc_tn: "canh_bao",
    phan_quyen: DEFAULT_PERMISSION_MATRIX,
    the_thuc_qd: {
      co_quan_chu_quan: "BỘ GIÁO DỤC VÀ ĐÀO TẠO",
      ten_truong: "TRƯỜNG ĐẠI HỌC CÔNG NGHỆ THÔNG TIN MẪU",
      ten_khoa: "KHOA CÔNG NGHỆ THÔNG TIN",
      dia_danh: "TP. Hồ Chí Minh",
      chuc_vu_nguoi_ky: "HIỆU TRƯỞNG",
      ho_ten_nguoi_ky: "PGS.TS. Nguyễn Minh Quân",
      can_cu_mac_dinh: [
        "Căn cứ Quy chế đào tạo đại học theo hệ thống tín chỉ hiện hành;",
        "Căn cứ Kế hoạch đào tạo năm học 2025 - 2026 của Nhà trường;",
      ],
    },
    dinh_muc_thu_lao: {
      huong_dan_tt: 400000,
      huong_dan_tn: 900000,
      truong_tieu_ban: 500000,
      thu_ky: 400000,
      thanh_vien: 350000,
      phan_bien: 400000,
    },
    email_domain_cho_phep: "truong.edu.vn",
  },

  giang_viens: [
    { id: "gv-1", ma_gv: "GV01", hoc_vi: "PGS.TS", ho_ten: "Nguyễn Văn An", chuc_vu: "Trưởng khoa", don_vi: "Khoa CNTT", email: "an.nv@truong.edu.vn", han_muc_sv: 12, co_the_lam_truong_tb: true, co_the_lam_thu_ky: false, dang_hoat_dong: true },
    { id: "gv-2", ma_gv: "GV02", hoc_vi: "TS", ho_ten: "Trần Thị Bình", chuc_vu: "Phó Trưởng khoa", don_vi: "Khoa CNTT", email: "binh.tt@truong.edu.vn", han_muc_sv: 12, co_the_lam_truong_tb: true, co_the_lam_thu_ky: false, dang_hoat_dong: true },
    { id: "gv-3", ma_gv: "GV03", hoc_vi: "TS", ho_ten: "Lê Hoàng Cường", chuc_vu: "Trưởng BM Hệ thống thông tin", don_vi: "BM HTTT", email: "cuong.lh@truong.edu.vn", han_muc_sv: 15, co_the_lam_truong_tb: true, co_the_lam_thu_ky: true, dang_hoat_dong: true },
    { id: "gv-4", ma_gv: "GV04", hoc_vi: "TS", ho_ten: "Phạm Minh Dũng", chuc_vu: "Trưởng BM Khoa học dữ liệu", don_vi: "BM KHDL", email: "dung.pm@truong.edu.vn", han_muc_sv: 15, co_the_lam_truong_tb: true, co_the_lam_thu_ky: true, dang_hoat_dong: true },
    { id: "gv-5", ma_gv: "GV05", hoc_vi: "TS", ho_ten: "Võ Thị Lan", chuc_vu: "Giảng viên chính", don_vi: "BM CNPM", email: "lan.vt@truong.edu.vn", han_muc_sv: 15, co_the_lam_truong_tb: true, co_the_lam_thu_ky: true, dang_hoat_dong: true },
    { id: "gv-6", ma_gv: "GV06", hoc_vi: "ThS", ho_ten: "Đặng Quốc Huy", chuc_vu: "Giảng viên", don_vi: "BM CNPM", email: "huy.dq@truong.edu.vn", han_muc_sv: 10, co_the_lam_truong_tb: false, co_the_lam_thu_ky: true, dang_hoat_dong: true },
    { id: "gv-7", ma_gv: "GV07", hoc_vi: "ThS", ho_ten: "Bùi Thu Hà", chuc_vu: "Giảng viên", don_vi: "BM HTTT", email: "ha.bt@truong.edu.vn", han_muc_sv: 10, co_the_lam_truong_tb: false, co_the_lam_thu_ky: true, dang_hoat_dong: true },
    { id: "gv-8", ma_gv: "GV08", hoc_vi: "ThS", ho_ten: "Hoàng Gia Khánh", chuc_vu: "Giảng viên", don_vi: "BM MMT", email: "khanh.hg@truong.edu.vn", han_muc_sv: 10, co_the_lam_truong_tb: false, co_the_lam_thu_ky: true, dang_hoat_dong: true },
    { id: "gv-9", ma_gv: "GV09", hoc_vi: "ThS", ho_ten: "Nguyễn Ngọc Mai", chuc_vu: "Giảng viên", don_vi: "BM KHDL", email: "mai.nn@truong.edu.vn", han_muc_sv: 10, co_the_lam_truong_tb: false, co_the_lam_thu_ky: true, dang_hoat_dong: true },
    { id: "gv-10", ma_gv: "GV10", hoc_vi: "ThS", ho_ten: "Đỗ Trọng Nghĩa", chuc_vu: "Giảng viên", don_vi: "BM MMT", email: "nghia.dt@truong.edu.vn", han_muc_sv: 10, co_the_lam_truong_tb: false, co_the_lam_thu_ky: true, dang_hoat_dong: true },
    { id: "gv-11", ma_gv: "GV11", hoc_vi: "TS", ho_ten: "Lý Thanh Phong", chuc_vu: "Giảng viên chính", don_vi: "BM CNPM", email: "phong.lt@truong.edu.vn", han_muc_sv: 12, co_the_lam_truong_tb: true, co_the_lam_thu_ky: true, dang_hoat_dong: true },
    { id: "gv-12", ma_gv: "GV12", hoc_vi: "ThS", ho_ten: "Phan Hải Yến", chuc_vu: "Giảng viên", don_vi: "BM HTTT", email: "yen.ph@truong.edu.vn", han_muc_sv: 10, co_the_lam_truong_tb: false, co_the_lam_thu_ky: true, dang_hoat_dong: true },
    { id: "gv-13", ma_gv: "GV13", hoc_vi: "ThS", ho_ten: "Trương Công Thành", chuc_vu: "Giảng viên", don_vi: "BM KHDL", email: "thanh.tc@truong.edu.vn", han_muc_sv: 10, co_the_lam_truong_tb: false, co_the_lam_thu_ky: true, dang_hoat_dong: true },
  ],

  don_vi_thuc_taps: [
    { id: "dv-1", ten_don_vi: "AI & Data Science Lab (Khoa)", loai: "lab_khoa", dia_chi: "Phòng B402", chi_tieu_lab: 12, dang_hoat_dong: true },
    { id: "dv-2", ten_don_vi: "IoT & Embedded Systems Lab (Khoa)", loai: "lab_khoa", dia_chi: "Phòng B405", chi_tieu_lab: 10, dang_hoat_dong: true },
    { id: "dv-3", ten_don_vi: "FPT Software HCM", loai: "doanh_nghiep", dia_chi: "Khu CNC Thủ Đức", nguoi_huong_dan_ngoai: "Anh Nguyễn Tùng", dang_hoat_dong: true },
    { id: "dv-4", ten_don_vi: "VNG Corporation", loai: "doanh_nghiep", dia_chi: "Q.7, TP.HCM", nguoi_huong_dan_ngoai: "Chị Lê Thảo", dang_hoat_dong: true },
    { id: "dv-5", ten_don_vi: "TMA Solutions", loai: "doanh_nghiep", dia_chi: "CVPM Quang Trung", nguoi_huong_dan_ngoai: "Anh Phạm Khoa", dang_hoat_dong: true },
    { id: "dv-6", ten_don_vi: "Viettel Digital", loai: "doanh_nghiep", dia_chi: "Q.10, TP.HCM", nguoi_huong_dan_ngoai: "Anh Đỗ Minh", dang_hoat_dong: true },
  ],

  rubrics: [
    {
      id: "rub-tn-hd-2026",
      hoc_phan: "TN",
      ap_dung_cho: "hoi_dong",
      phien_ban: "2026.1",
      ten_rubric: "Rubric Hội đồng Tốt nghiệp v2026",
      dang_su_dung: true,
      tieu_chi: [
        { id: "c1", ma_clo: "CLO1", ten_tieu_chi: "Phân tích bài toán & Cơ sở lý thuyết", mo_ta: "Xác định rõ mục tiêu, phạm vi, khảo sát nghiên cứu liên quan", trong_so: 20 },
        { id: "c2", ma_clo: "CLO2", ten_tieu_chi: "Thiết kế hệ thống & Kiến trúc", mo_ta: "Sơ đồ kiến trúc, thiết kế dữ liệu/mô hình hợp lý", trong_so: 20 },
        { id: "c3", ma_clo: "CLO3", ten_tieu_chi: "Cài đặt, Demo & Thực nghiệm", mo_ta: "Sản phẩm chạy ổn định, kiểm thử/đánh giá định lượng", trong_so: 25 },
        { id: "c4", ma_clo: "CLO4", ten_tieu_chi: "Hình thức & Chất lượng cuốn báo cáo", mo_ta: "Trình bày đúng chuẩn, văn phong khoa học, trích dẫn", trong_so: 15 },
        { id: "c5", ma_clo: "CLO5", ten_tieu_chi: "Kỹ năng thuyết trình & Trả lời phản biện", mo_ta: "Nắm chắc giải pháp, trả lời thuyết phục", trong_so: 20 },
      ],
    },
    {
      id: "rub-tt-hd-2026",
      hoc_phan: "TT",
      ap_dung_cho: "hoi_dong",
      phien_ban: "2026.1",
      ten_rubric: "Rubric Hội đồng Thực tập v2026",
      dang_su_dung: true,
      tieu_chi: [
        { id: "t1", ma_clo: "CLO1", ten_tieu_chi: "Tuân thủ quy trình & Tác phong nghề nghiệp", mo_ta: "Đáp ứng yêu cầu đơn vị thực tập / Lab", trong_so: 20 },
        { id: "t2", ma_clo: "CLO2", ten_tieu_chi: "Mức độ hoàn thành công việc được giao", mo_ta: "Kết quả sản phẩm/nhiệm vụ thực tế", trong_so: 35 },
        { id: "t3", ma_clo: "CLO3", ten_tieu_chi: "Báo cáo thực tập & Minh chứng", mo_ta: "Trình bày rõ ràng, đầy đủ minh chứng công việc", trong_so: 25 },
        { id: "t4", ma_clo: "CLO4", ten_tieu_chi: "Trình bày & Phản biện", mo_ta: "Giao tiếp kỹ thuật mạch lạc", trong_so: 20 },
      ],
    },
  ],

  // 23 SV K2022 + 31 SV K2023 = 54 SV
  sinh_viens: [
    // K2022 (23 SV)
    { mssv: "225101", ho_dem: "Nguyễn Văn", ten: "Anh", lop: "CNTT22A", khoa_hoc: "K2022", email: "225101@truong.edu.vn", sdt: "0901000001" },
    { mssv: "225102", ho_dem: "Trần Thị", ten: "Bích", lop: "CNTT22A", khoa_hoc: "K2022", email: "225102@truong.edu.vn", sdt: "0901000002" },
    { mssv: "225103", ho_dem: "Lê Minh", ten: "Châu", lop: "CNTT22A", khoa_hoc: "K2022", email: "225103@truong.edu.vn", sdt: "0901000003" },
    { mssv: "225104", ho_dem: "Phạm Quốc", ten: "Đạt", lop: "CNTT22A", khoa_hoc: "K2022", email: "225104@truong.edu.vn", sdt: "0901000004" },
    { mssv: "225105", ho_dem: "Võ Hoàng", ten: "Giang", lop: "CNTT22A", khoa_hoc: "K2022", email: "225105@truong.edu.vn", sdt: "0901000005" },
    { mssv: "225106", ho_dem: "Đặng Thị", ten: "Hạnh", lop: "CNTT22A", khoa_hoc: "K2022", email: "225106@truong.edu.vn", sdt: "0901000006" },
    { mssv: "225107", ho_dem: "Bùi Gia", ten: "Hưng", lop: "CNTT22A", khoa_hoc: "K2022", email: "225107@truong.edu.vn", sdt: "0901000007" },
    { mssv: "225108", ho_dem: "Hoàng Tuấn", ten: "Kiệt", lop: "CNTT22A", khoa_hoc: "K2022", email: "225108@truong.edu.vn", sdt: "0901000008" },
    { mssv: "225109", ho_dem: "Nguyễn Phương", ten: "Linh", lop: "CNTT22A", khoa_hoc: "K2022", email: "225109@truong.edu.vn", sdt: "0901000009" },
    { mssv: "225110", ho_dem: "Đỗ Đức", ten: "Mạnh", lop: "CNTT22A", khoa_hoc: "K2022", email: "225110@truong.edu.vn", sdt: "0901000010" },
    { mssv: "225111", ho_dem: "Lý Bảo", ten: "Ngọc", lop: "CNTT22A", khoa_hoc: "K2022", email: "225111@truong.edu.vn", sdt: "0901000011" },
    { mssv: "225112", ho_dem: "Phan Thanh", ten: "Phúc", lop: "CNTT22A", khoa_hoc: "K2022", email: "225112@truong.edu.vn", sdt: "0901000012" },
    { mssv: "225113", ho_dem: "Trương Minh", ten: "Quân", lop: "CNTT22B", khoa_hoc: "K2022", email: "225113@truong.edu.vn", sdt: "0901000013" },
    { mssv: "225114", ho_dem: "Nguyễn Thảo", ten: "Quyên", lop: "CNTT22B", khoa_hoc: "K2022", email: "225114@truong.edu.vn", sdt: "0901000014" },
    { mssv: "225115", ho_dem: "Trần Hữu", ten: "Sơn", lop: "CNTT22B", khoa_hoc: "K2022", email: "225115@truong.edu.vn", sdt: "0901000015" },
    { mssv: "225116", ho_dem: "Lê Khánh", ten: "Tâm", lop: "CNTT22B", khoa_hoc: "K2022", email: "225116@truong.edu.vn", sdt: "0901000016" },
    { mssv: "225117", ho_dem: "Phạm Anh", ten: "Thư", lop: "CNTT22B", khoa_hoc: "K2022", email: "225117@truong.edu.vn", sdt: "0901000017" },
    { mssv: "225118", ho_dem: "Võ Văn", ten: "Toàn", lop: "CNTT22B", khoa_hoc: "K2022", email: "225118@truong.edu.vn", sdt: "0901000018" },
    { mssv: "225119", ho_dem: "Đặng Minh", ten: "Trang", lop: "CNTT22B", khoa_hoc: "K2022", email: "225119@truong.edu.vn", sdt: "0901000019" },
    { mssv: "225120", ho_dem: "Bùi Đức", ten: "Trung", lop: "CNTT22B", khoa_hoc: "K2022", email: "225120@truong.edu.vn", sdt: "0901000020" },
    { mssv: "225121", ho_dem: "Hoàng Ngọc", ten: "Uyên", lop: "CNTT22B", khoa_hoc: "K2022", email: "225121@truong.edu.vn", sdt: "0901000021" },
    { mssv: "225122", ho_dem: "Nguyễn Thành", ten: "Vinh", lop: "CNTT22B", khoa_hoc: "K2022", email: "225122@truong.edu.vn", sdt: "0901000022", ghi_chu: "Bảo lưu sang đợt sau" },
    { mssv: "225123", ho_dem: "Đỗ Kim", ten: "Xuân", lop: "CNTT22B", khoa_hoc: "K2022", email: "225123@truong.edu.vn", sdt: "0901000023", ghi_chu: "Chưa đủ tín chỉ" },

    // K2023 (31 SV)
    ...Array.from({ length: 31 }, (_, idx) => {
      const n = idx + 1;
      const hos = ["Nguyễn Minh", "Trần Gia", "Lê Hoàng", "Phạm Thu", "Võ Đức", "Đặng Bảo", "Bùi Ngọc", "Hoàng Tuấn", "Đỗ Khánh", "Phan Anh"];
      const tens = ["An", "Bình", "Chi", "Dũng", "Duyên", "Hà", "Hải", "Huy", "Khang", "Khoa", "Lan", "Long", "Mai", "Nam", "Ngân", "Nhân", "Nhi", "Phong", "Phúc", "Quân", "Quỳnh", "Tài", "Thảo", "Thiện", "Thịnh", "Tiến", "Trang", "Tú", "Uyên", "Vy", "Yến"];
      const mssv = `2351${String(n).padStart(2, "0")}`;
      return {
        mssv,
        ho_dem: hos[idx % hos.length],
        ten: tens[idx % tens.length],
        lop: idx < 16 ? "CNTT23A" : "CNTT23B",
        khoa_hoc: "K2023",
        email: `${mssv}@truong.edu.vn`,
        sdt: `09020000${String(n).padStart(2, "0")}`,
      };
    }),
  ],

  dot_bao_caos: [
    {
      id: "dot-tn-05-2026",
      hoc_phan: "TN",
      loai_dot: "chinh_thuc",
      ten_dot: "Tốt nghiệp Đợt tháng 05/2026",
      thang: 5,
      nam: 2026,
      ma_mon: "IT499",
      trong_so_gvhd: 30,
      trong_so_hd: 70,
      rubric_hd_id: "rub-tn-hd-2026",
      truong_hoi_dong_id: "gv-1",
      link_drive_dot: "https://drive.google.com/drive/folders/1TN202605_KHOA_CNTT_TONGHOP",
      cau_hinh_phan_tu_dong: {
        so_thanh_vien_moi_tb: 3,
        giu_gv_da_gan: true,
        tranh_gvhd_cham_nhom_minh: true,
        gom_theo_tu_khoa: false,
      },
      so_qd_hoi_dong: "142/QĐ-ĐHCNTT",
      ngay_qd_hoi_dong: "2026-05-10",
      so_qd_cong_nhan: "189/QĐ-ĐHCNTT",
      ngay_qd_cong_nhan: "2026-05-28",
      so_to_trinh_dac_cach: "24/TTr-CNTT",
      ngay_to_trinh: "2026-05-20",
      snapshot_cai_dat: {
        diem_dat: 5.0,
        bat_diem_liet_thanh_phan: false,
        nguong_diem_liet_gvhd: 5.0,
        nguong_diem_liet_hd: 5.0,
        nguong_canh_bao_lech_hd: 2.0,
        dac_cach_hien_trong_qd_hd: "chung_co_ghi_chu",
        kiem_tra_tien_quyet_tt_truoc_tn: "canh_bao",
        the_thuc_qd: {
          co_quan_chu_quan: "BỘ GIÁO DỤC VÀ ĐÀO TẠO",
          ten_truong: "TRƯỜNG ĐẠI HỌC CÔNG NGHỆ THÔNG TIN MẪU",
          ten_khoa: "KHOA CÔNG NGHỆ THÔNG TIN",
          dia_danh: "TP. Hồ Chí Minh",
          chuc_vu_nguoi_ky: "HIỆU TRƯỞNG",
          ho_ten_nguoi_ky: "PGS.TS. Nguyễn Minh Quân",
          can_cu_mac_dinh: [
            "Căn cứ Quy chế đào tạo đại học theo hệ thống tín chỉ hiện hành;",
            "Căn cứ Kế hoạch đào tạo năm học 2025 - 2026 của Nhà trường;",
          ],
        },
      },
      trang_thai: "hoan_tat",
      ghi_chu: "Đợt Tốt nghiệp K2022 áp dụng trọng số riêng 30/70.",
    },
    {
      id: "dot-tt-12-2026",
      hoc_phan: "TT",
      loai_dot: "chinh_thuc",
      ten_dot: "Thực tập Đợt tháng 12/2026",
      thang: 12,
      nam: 2026,
      ma_mon: "IT491",
      trong_so_gvhd: 20,
      trong_so_hd: 80,
      rubric_hd_id: "rub-tt-hd-2026",
      truong_hoi_dong_id: "gv-1",
      link_drive_dot: "https://drive.google.com/drive/folders/1TT202612_K2023_TONGHOP",
      cau_hinh_phan_tu_dong: {
        so_thanh_vien_moi_tb: 3,
        giu_gv_da_gan: true,
        tranh_gvhd_cham_nhom_minh: true,
        gom_theo_tu_khoa: false,
      },
      snapshot_cai_dat: {
        diem_dat: 5.0,
        bat_diem_liet_thanh_phan: false,
        nguong_diem_liet_gvhd: 5.0,
        nguong_diem_liet_hd: 5.0,
        nguong_canh_bao_lech_hd: 2.0,
        dac_cach_hien_trong_qd_hd: "chung_co_ghi_chu",
        kiem_tra_tien_quyet_tt_truoc_tn: "canh_bao",
        the_thuc_qd: {
          co_quan_chu_quan: "BỘ GIÁO DỤC VÀ ĐÀO TẠO",
          ten_truong: "TRƯỜNG ĐẠI HỌC CÔNG NGHỆ THÔNG TIN MẪU",
          ten_khoa: "KHOA CÔNG NGHỆ THÔNG TIN",
          dia_danh: "TP. Hồ Chí Minh",
          chuc_vu_nguoi_ky: "HIỆU TRƯỞNG",
          ho_ten_nguoi_ky: "PGS.TS. Nguyễn Minh Quân",
          can_cu_mac_dinh: [
            "Căn cứ Quy chế đào tạo đại học theo hệ thống tín chỉ hiện hành;",
          ],
        },
      },
      trang_thai: "dang_thuc_hien",
      ghi_chu: "Sẵn sàng để thử 2 nút Phân tự động GV & SV/Nhóm và Import Excel.",
    },
  ],

  tieu_bans: [
    // Batch 1 (TN 05/2026)
    { id: "tb-tn-1", dot_id: "dot-tn-05-2026", ten_tieu_ban: "Tiểu ban 1", ngay_bao_ve: "2026-05-22", gio_bat_dau: "08:00", gio_ket_thuc: "11:30", phong: "P.B302", thu_tu: 1 },
    { id: "tb-tn-2", dot_id: "dot-tn-05-2026", ten_tieu_ban: "Tiểu ban 2", ngay_bao_ve: "2026-05-22", gio_bat_dau: "08:00", gio_ket_thuc: "11:30", phong: "P.B304", thu_tu: 2 },
    // Batch 2 (TT 12/2026) - intentionally empty for auto-assign demo!
    { id: "tb-tt-1", dot_id: "dot-tt-12-2026", ten_tieu_ban: "Tiểu ban 1", ngay_bao_ve: "2026-12-29", gio_bat_dau: "08:00", gio_ket_thuc: "11:30", phong: "P.A201", thu_tu: 1 },
    { id: "tb-tt-2", dot_id: "dot-tt-12-2026", ten_tieu_ban: "Tiểu ban 2", ngay_bao_ve: "2026-12-29", gio_bat_dau: "08:00", gio_ket_thuc: "11:30", phong: "P.A203", thu_tu: 2 },
  ],

  thanh_vien_hds: [
    // TB1 TN 05/2026
    { id: "tv-tn-1", tieu_ban_id: "tb-tn-1", giang_vien_id: "gv-1", vai_tro: "truong_tieu_ban", snapshot_hoc_vi: "PGS.TS", snapshot_ho_ten: "Nguyễn Văn An", snapshot_chuc_vu: "Trưởng khoa", thu_tu: 1 },
    { id: "tv-tn-2", tieu_ban_id: "tb-tn-1", giang_vien_id: "gv-6", vai_tro: "thu_ky", snapshot_hoc_vi: "ThS", snapshot_ho_ten: "Đặng Quốc Huy", snapshot_chuc_vu: "Giảng viên", thu_tu: 2 },
    { id: "tv-tn-3", tieu_ban_id: "tb-tn-1", giang_vien_id: "gv-8", vai_tro: "thanh_vien", snapshot_hoc_vi: "ThS", snapshot_ho_ten: "Hoàng Gia Khánh", snapshot_chuc_vu: "Giảng viên", thu_tu: 3 },
    // TB2 TN 05/2026
    { id: "tv-tn-4", tieu_ban_id: "tb-tn-2", giang_vien_id: "gv-2", vai_tro: "truong_tieu_ban", snapshot_hoc_vi: "TS", snapshot_ho_ten: "Trần Thị Bình", snapshot_chuc_vu: "Phó Trưởng khoa", thu_tu: 1 },
    { id: "tv-tn-5", tieu_ban_id: "tb-tn-2", giang_vien_id: "gv-7", vai_tro: "thu_ky", snapshot_hoc_vi: "ThS", snapshot_ho_ten: "Bùi Thu Hà", snapshot_chuc_vu: "Giảng viên", thu_tu: 2 },
    { id: "tv-tn-6", tieu_ban_id: "tb-tn-2", giang_vien_id: "gv-9", vai_tro: "thanh_vien", snapshot_hoc_vi: "ThS", snapshot_ho_ten: "Nguyễn Ngọc Mai", snapshot_chuc_vu: "Giảng viên", thu_tu: 3 },
  ],

  nhom_de_tais: [
    // Batch 1 (TN 05/2026) - 13 groups/individuals covering 21 students
    { id: "nh-tn-01", dot_id: "dot-tn-05-2026", ma_nhom: "N01", hinh_thuc: "nhom", ten_de_tai: "Hệ thống gợi ý học phần cá nhân hóa bằng Graph Neural Networks", gvhd_id: "gv-4", tieu_ban_id: "tb-tn-1", thu_tu_bao_ve: 1, link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tn-N01", tu_khoa: ["AI", "RecSys"], ghi_chu_doc_truoc: "Hỏi thêm cách xử lý cold-start cho sinh viên năm nhất và tập dữ liệu kiểm thử.", da_doc_boi_hd: true },
    { id: "nh-tn-02", dot_id: "dot-tn-05-2026", ma_nhom: "N02", hinh_thuc: "nhom", ten_de_tai: "Nền tảng quản lý học vụ và chấm Rubric bằng mã QR thời gian thực", gvhd_id: "gv-3", tieu_ban_id: "tb-tn-1", thu_tu_bao_ve: 2, link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tn-N02", tu_khoa: ["Web", "Realtime"], ghi_chu_doc_truoc: "Kiểm tra cơ chế chống ghi đè khi nhiều giảng viên nộp điểm đồng thời.", da_doc_boi_hd: true },
    { id: "nh-tn-03", dot_id: "dot-tn-05-2026", ma_nhom: "N03", hinh_thuc: "nhom", ten_de_tai: "Ứng dụng thị giác máy tính phát hiện lỗi bề mặt sản phẩm công nghiệp", gvhd_id: "gv-5", tieu_ban_id: "tb-tn-1", thu_tu_bao_ve: 3, link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tn-N03", tu_khoa: ["CV", "AI"], da_doc_boi_hd: false },
    { id: "nh-tn-04", dot_id: "dot-tn-05-2026", ma_nhom: "CN04", hinh_thuc: "ca_nhan", ten_de_tai: "Phân tích bất thường lưu lượng mạng nội bộ bằng Isolation Forest", gvhd_id: "gv-10", tieu_ban_id: "tb-tn-1", thu_tu_bao_ve: 4, link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tn-CN04", tu_khoa: ["Security", "ML"], ghi_chu_doc_truoc: "Làm rõ tỷ lệ false positive ở chương 4.", da_doc_boi_hd: true },
    { id: "nh-tn-05", dot_id: "dot-tn-05-2026", ma_nhom: "N05", hinh_thuc: "nhom", ten_de_tai: "Hệ thống IoT giám sát chất lượng không khí khuôn viên trường", gvhd_id: "gv-11", tieu_ban_id: "tb-tn-1", thu_tu_bao_ve: 5, link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tn-N05", tu_khoa: ["IoT"], da_doc_boi_hd: false },
    { id: "nh-tn-06", dot_id: "dot-tn-05-2026", ma_nhom: "CN06", hinh_thuc: "ca_nhan", ten_de_tai: "Chatbot RAG tra cứu quy chế đào tạo tiếng Việt", gvhd_id: "gv-4", tieu_ban_id: "tb-tn-1", thu_tu_bao_ve: 6, link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tn-CN06", tu_khoa: ["LLM", "NLP"], da_doc_boi_hd: true },
    { id: "nh-tn-07", dot_id: "dot-tn-05-2026", ma_nhom: "N07", hinh_thuc: "nhom", ten_de_tai: "Sàn thương mại điện tử xanh tích hợp tối ưu tuyến giao hàng", gvhd_id: "gv-3", tieu_ban_id: "tb-tn-2", thu_tu_bao_ve: 1, link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tn-N07", tu_khoa: ["Web", "Optimization"], da_doc_boi_hd: true },
    { id: "nh-tn-08", dot_id: "dot-tn-05-2026", ma_nhom: "N08", hinh_thuc: "nhom", ten_de_tai: "Ứng dụng di động theo dõi sức khỏe người cao tuổi tích hợp cảnh báo té ngã", gvhd_id: "gv-5", tieu_ban_id: "tb-tn-2", thu_tu_bao_ve: 2, link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tn-N08", tu_khoa: ["Mobile", "IoT"], da_doc_boi_hd: true },
    { id: "nh-tn-09", dot_id: "dot-tn-05-2026", ma_nhom: "CN09", hinh_thuc: "ca_nhan", ten_de_tai: "Nền tảng microservices quản lý đặt lịch phòng lab", gvhd_id: "gv-11", tieu_ban_id: "tb-tn-2", thu_tu_bao_ve: 3, link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tn-CN09", tu_khoa: ["Web", "Cloud"], da_doc_boi_hd: false },
    { id: "nh-tn-10", dot_id: "dot-tn-05-2026", ma_nhom: "N10", hinh_thuc: "nhom", ten_de_tai: "Mô hình dự báo nhu cầu điện năng khu công nghiệp bằng Temporal Fusion Transformer", gvhd_id: "gv-13", tieu_ban_id: "tb-tn-2", thu_tu_bao_ve: 4, link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tn-N10", tu_khoa: ["AI", "TimeSeries"], da_doc_boi_hd: true },
    { id: "nh-tn-11", dot_id: "dot-tn-05-2026", ma_nhom: "N11", hinh_thuc: "nhom", ten_de_tai: "Hệ thống OCR số hóa hóa đơn và tự động đối soát kế toán", gvhd_id: "gv-12", tieu_ban_id: "tb-tn-2", thu_tu_bao_ve: 5, link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tn-N11", tu_khoa: ["OCR", "AI"], da_doc_boi_hd: true },
    { id: "nh-tn-12", dot_id: "dot-tn-05-2026", ma_nhom: "CN12", hinh_thuc: "ca_nhan", ten_de_tai: "Đặc cách: Nghiên cứu học sâu giải mã ảnh y tế (Giải Nhất NCKH SV)", gvhd_id: "gv-1", tieu_ban_id: "tb-tn-2", thu_tu_bao_ve: 6, link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tn-CN12", tu_khoa: ["AI", "Medical"], da_doc_boi_hd: true },
    { id: "nh-tn-13", dot_id: "dot-tn-05-2026", ma_nhom: "CN13", hinh_thuc: "ca_nhan", ten_de_tai: "Xây dựng cổng thông tin cựu sinh viên trên Next.js", gvhd_id: "gv-12", tieu_ban_id: "tb-tn-2", thu_tu_bao_ve: 7, link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tn-CN13", tu_khoa: ["Web"], da_doc_boi_hd: false },

    // Batch 2 (TT 12/2026 - K2023) - unassigned tieu_ban_id so user can test 2 auto-assign buttons immediately!
    { id: "nh-tt-01", dot_id: "dot-tt-12-2026", ma_nhom: "TT01", hinh_thuc: "nhom", ten_de_tai: "Xây dựng pipeline ETL dữ liệu bán lẻ trên Apache Airflow", gvhd_id: "gv-4", tu_khoa: ["Data", "Cloud"], link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tt-TT01" },
    { id: "nh-tt-02", dot_id: "dot-tt-12-2026", ma_nhom: "TT02", hinh_thuc: "nhom", ten_de_tai: "Phát triển dashboard giám sát SLA dịch vụ ngân hàng số", gvhd_id: "gv-3", tu_khoa: ["Web", "Data"], link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tt-TT02" },
    { id: "nh-tt-03", dot_id: "dot-tt-12-2026", ma_nhom: "TT03", hinh_thuc: "nhom", ten_de_tai: "Kiểm thử tự động ứng dụng Web bằng Playwright & CI/CD", gvhd_id: "gv-5", tu_khoa: ["QA", "DevOps"], link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tt-TT03" },
    { id: "nh-tt-04", dot_id: "dot-tt-12-2026", ma_nhom: "TT04", hinh_thuc: "nhom", ten_de_tai: "Ứng dụng Flutter hỗ trợ đặt lịch khám phòng mạch", gvhd_id: "gv-6", tu_khoa: ["Mobile"], link_drive_thu_muc: "" },
    { id: "nh-tt-05", dot_id: "dot-tt-12-2026", ma_nhom: "TT05", hinh_thuc: "nhom", ten_de_tai: "Thiết kế mô-đun quản lý kho trên ERP Odoo", gvhd_id: "gv-7", tu_khoa: ["ERP", "Web"], link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tt-TT05" },
    { id: "nh-tt-06", dot_id: "dot-tt-12-2026", ma_nhom: "TT06", hinh_thuc: "nhom", ten_de_tai: "Nghiên cứu fine-tune mô hình LLM nhỏ tại AI & Data Lab", gvhd_id: "gv-1", tu_khoa: ["AI", "LLM"], link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tt-TT06" },
    { id: "nh-tt-07", dot_id: "dot-tt-12-2026", ma_nhom: "TT07", hinh_thuc: "nhom", ten_de_tai: "Triển khai mạng cảm biến nông nghiệp tại IoT Lab", gvhd_id: "gv-2", tu_khoa: ["IoT"], link_drive_thu_muc: "" },
    { id: "nh-tt-08", dot_id: "dot-tt-12-2026", ma_nhom: "CNTT08", hinh_thuc: "ca_nhan", ten_de_tai: "Tối ưu truy vấn PostgreSQL cho hệ thống đặt vé", gvhd_id: "gv-8", tu_khoa: ["DB"], link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tt-CNTT08" },
    { id: "nh-tt-09", dot_id: "dot-tt-12-2026", ma_nhom: "CNTT09", hinh_thuc: "ca_nhan", ten_de_tai: "Xây dựng API Gateway và Rate Limiter với Go", gvhd_id: "gv-10", tu_khoa: ["Backend", "Cloud"], link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tt-CNTT09" },
    { id: "nh-tt-10", dot_id: "dot-tt-12-2026", ma_nhom: "CNTT10", hinh_thuc: "ca_nhan", ten_de_tai: "Phân tích cảm xúc bình luận khách hàng thương mại điện tử", gvhd_id: "gv-9", tu_khoa: ["NLP", "AI"], link_drive_thu_muc: "" },
    { id: "nh-tt-11", dot_id: "dot-tt-12-2026", ma_nhom: "CNTT11", hinh_thuc: "ca_nhan", ten_de_tai: "Triển khai giám sát Kubernetes bằng Prometheus & Grafana", gvhd_id: "gv-11", tu_khoa: ["DevOps", "Cloud"], link_drive_thu_muc: "https://drive.google.com/drive/folders/demo-tt-CNTT11" },
  ],

  luot_bao_caos: [
    // Batch 1 (TN 05/2026 - 21 students K2022)
    { id: "lr-tn-01", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225101", nhom_de_tai_id: "nh-tn-01", tieu_ban_id: "tb-tn-1", lan_thu: 1, gvhd_id: "gv-4", ten_de_tai: "Hệ thống gợi ý học phần cá nhân hóa bằng Graph Neural Networks", trang_thai_du_thi: "binh_thuong", diem_gvhd: 8.5, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tn-02", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225102", nhom_de_tai_id: "nh-tn-01", tieu_ban_id: "tb-tn-1", lan_thu: 1, gvhd_id: "gv-4", ten_de_tai: "Hệ thống gợi ý học phần cá nhân hóa bằng Graph Neural Networks", trang_thai_du_thi: "binh_thuong", diem_gvhd: 8.5, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tn-03", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225103", nhom_de_tai_id: "nh-tn-02", tieu_ban_id: "tb-tn-1", lan_thu: 1, gvhd_id: "gv-3", ten_de_tai: "Nền tảng quản lý học vụ và chấm Rubric bằng mã QR thời gian thực", trang_thai_du_thi: "binh_thuong", diem_gvhd: 9.0, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tn-04", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225104", nhom_de_tai_id: "nh-tn-02", tieu_ban_id: "tb-tn-1", lan_thu: 1, gvhd_id: "gv-3", ten_de_tai: "Nền tảng quản lý học vụ và chấm Rubric bằng mã QR thời gian thực", trang_thai_du_thi: "binh_thuong", diem_gvhd: 8.0, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    // Rounding edge case: GVHD 5.0, Council 5.0 / 5.0 / 4.8 -> exact avg 4.9333 -> 4.9533 -> 5.0 (DAT)!
    { id: "lr-tn-05", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225105", nhom_de_tai_id: "nh-tn-03", tieu_ban_id: "tb-tn-1", lan_thu: 1, gvhd_id: "gv-5", ten_de_tai: "Ứng dụng thị giác máy tính phát hiện lỗi bề mặt sản phẩm công nghiệp", trang_thai_du_thi: "binh_thuong", diem_gvhd: 5.0, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null, ghi_chu: "Case kiểm chứng làm tròn cuối (4.9533 → 5.0)" },
    { id: "lr-tn-06", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225106", nhom_de_tai_id: "nh-tn-03", tieu_ban_id: "tb-tn-1", lan_thu: 1, gvhd_id: "gv-5", ten_de_tai: "Ứng dụng thị giác máy tính phát hiện lỗi bề mặt sản phẩm công nghiệp", trang_thai_du_thi: "binh_thuong", diem_gvhd: 7.5, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    // Large spread warning case (Δ = 2.5 > 2.0)
    { id: "lr-tn-07", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225107", nhom_de_tai_id: "nh-tn-04", tieu_ban_id: "tb-tn-1", lan_thu: 1, gvhd_id: "gv-10", ten_de_tai: "Phân tích bất thường lưu lượng mạng nội bộ bằng Isolation Forest", trang_thai_du_thi: "binh_thuong", diem_gvhd: 7.0, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tn-08", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225108", nhom_de_tai_id: "nh-tn-05", tieu_ban_id: "tb-tn-1", lan_thu: 1, gvhd_id: "gv-11", ten_de_tai: "Hệ thống IoT giám sát chất lượng không khí khuôn viên trường", trang_thai_du_thi: "binh_thuong", diem_gvhd: 8.0, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tn-09", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225109", nhom_de_tai_id: "nh-tn-05", tieu_ban_id: "tb-tn-1", lan_thu: 1, gvhd_id: "gv-11", ten_de_tai: "Hệ thống IoT giám sát chất lượng không khí khuôn viên trường", trang_thai_du_thi: "binh_thuong", diem_gvhd: 7.5, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tn-10", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225110", nhom_de_tai_id: "nh-tn-06", tieu_ban_id: "tb-tn-1", lan_thu: 1, gvhd_id: "gv-4", ten_de_tai: "Chatbot RAG tra cứu quy chế đào tạo tiếng Việt", trang_thai_du_thi: "binh_thuong", diem_gvhd: 8.8, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },

    { id: "lr-tn-11", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225111", nhom_de_tai_id: "nh-tn-07", tieu_ban_id: "tb-tn-2", lan_thu: 1, gvhd_id: "gv-3", ten_de_tai: "Sàn thương mại điện tử xanh tích hợp tối ưu tuyến giao hàng", trang_thai_du_thi: "binh_thuong", diem_gvhd: 7.5, diem_hd_nhap_tay: 7.8, dac_cach_diem_quy_doi: null },
    { id: "lr-tn-12", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225112", nhom_de_tai_id: "nh-tn-07", tieu_ban_id: "tb-tn-2", lan_thu: 1, gvhd_id: "gv-3", ten_de_tai: "Sàn thương mại điện tử xanh tích hợp tối ưu tuyến giao hàng", trang_thai_du_thi: "binh_thuong", diem_gvhd: 7.5, diem_hd_nhap_tay: 7.4, dac_cach_diem_quy_doi: null },
    { id: "lr-tn-13", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225113", nhom_de_tai_id: "nh-tn-08", tieu_ban_id: "tb-tn-2", lan_thu: 1, gvhd_id: "gv-5", ten_de_tai: "Ứng dụng di động theo dõi sức khỏe người cao tuổi tích hợp cảnh báo té ngã", trang_thai_du_thi: "binh_thuong", diem_gvhd: 8.2, diem_hd_nhap_tay: 8.0, dac_cach_diem_quy_doi: null },
    { id: "lr-tn-14", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225114", nhom_de_tai_id: "nh-tn-08", tieu_ban_id: "tb-tn-2", lan_thu: 1, gvhd_id: "gv-5", ten_de_tai: "Ứng dụng di động theo dõi sức khỏe người cao tuổi tích hợp cảnh báo té ngã", trang_thai_du_thi: "binh_thuong", diem_gvhd: 8.0, diem_hd_nhap_tay: 8.0, dac_cach_diem_quy_doi: null },
    { id: "lr-tn-15", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225115", nhom_de_tai_id: "nh-tn-09", tieu_ban_id: "tb-tn-2", lan_thu: 1, gvhd_id: "gv-11", ten_de_tai: "Nền tảng microservices quản lý đặt lịch phòng lab", trang_thai_du_thi: "binh_thuong", diem_gvhd: 6.5, diem_hd_nhap_tay: 6.8, dac_cach_diem_quy_doi: null },
    { id: "lr-tn-16", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225116", nhom_de_tai_id: "nh-tn-10", tieu_ban_id: "tb-tn-2", lan_thu: 1, gvhd_id: "gv-13", ten_de_tai: "Mô hình dự báo nhu cầu điện năng khu công nghiệp bằng Temporal Fusion Transformer", trang_thai_du_thi: "binh_thuong", diem_gvhd: 9.0, diem_hd_nhap_tay: 8.7, dac_cach_diem_quy_doi: null },
    { id: "lr-tn-17", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225117", nhom_de_tai_id: "nh-tn-10", tieu_ban_id: "tb-tn-2", lan_thu: 1, gvhd_id: "gv-13", ten_de_tai: "Mô hình dự báo nhu cầu điện năng khu công nghiệp bằng Temporal Fusion Transformer", trang_thai_du_thi: "binh_thuong", diem_gvhd: 8.5, diem_hd_nhap_tay: 8.5, dac_cach_diem_quy_doi: null },
    { id: "lr-tn-18", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225118", nhom_de_tai_id: "nh-tn-11", tieu_ban_id: "tb-tn-2", lan_thu: 1, gvhd_id: "gv-12", ten_de_tai: "Hệ thống OCR số hóa hóa đơn và tự động đối soát kế toán", trang_thai_du_thi: "binh_thuong", diem_gvhd: 4.5, diem_hd_nhap_tay: 4.0, dac_cach_diem_quy_doi: null, ghi_chu: "Không đạt -> vào DS chờ làm lại" },
    { id: "lr-tn-19", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225119", nhom_de_tai_id: "nh-tn-11", tieu_ban_id: "tb-tn-2", lan_thu: 1, gvhd_id: "gv-12", ten_de_tai: "Hệ thống OCR số hóa hóa đơn và tự động đối soát kế toán", trang_thai_du_thi: "binh_thuong", diem_gvhd: 7.0, diem_hd_nhap_tay: 7.2, dac_cach_diem_quy_doi: null },
    // Dac cach
    { id: "lr-tn-20", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225120", nhom_de_tai_id: "nh-tn-12", tieu_ban_id: "tb-tn-2", lan_thu: 1, gvhd_id: "gv-1", ten_de_tai: "Đặc cách: Nghiên cứu học sâu giải mã ảnh y tế (Giải Nhất NCKH SV)", trang_thai_du_thi: "dac_cach", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_loai: "Giải Nhất NCKH cấp Trường", dac_cach_so_qd: "88/QĐ-NCKH", dac_cach_diem_quy_doi: 9.5 },
    // Vang
    { id: "lr-tn-21", dot_id: "dot-tn-05-2026", sinh_vien_mssv: "225121", nhom_de_tai_id: "nh-tn-13", tieu_ban_id: "tb-tn-2", lan_thu: 1, gvhd_id: "gv-12", ten_de_tai: "Xây dựng cổng thông tin cựu sinh viên trên Next.js", trang_thai_du_thi: "vang", diem_gvhd: 6.5, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null, ghi_chu: "Vắng buổi bảo vệ không lý do" },

    // Batch 2 (TT 12/2026 - 18 students K2023)
    { id: "lr-tt-01", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235101", nhom_de_tai_id: "nh-tt-01", lan_thu: 1, gvhd_id: "gv-4", ten_de_tai: "Xây dựng pipeline ETL dữ liệu bán lẻ trên Apache Airflow", don_vi_thuc_tap_id: "dv-3", trang_thai_du_thi: "binh_thuong", diem_gvhd: 8.5, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-02", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235102", nhom_de_tai_id: "nh-tt-01", lan_thu: 1, gvhd_id: "gv-4", ten_de_tai: "Xây dựng pipeline ETL dữ liệu bán lẻ trên Apache Airflow", don_vi_thuc_tap_id: "dv-3", trang_thai_du_thi: "binh_thuong", diem_gvhd: 8.0, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-03", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235103", nhom_de_tai_id: "nh-tt-02", lan_thu: 1, gvhd_id: "gv-3", ten_de_tai: "Phát triển dashboard giám sát SLA dịch vụ ngân hàng số", don_vi_thuc_tap_id: "dv-4", trang_thai_du_thi: "binh_thuong", diem_gvhd: 8.5, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-04", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235104", nhom_de_tai_id: "nh-tt-02", lan_thu: 1, gvhd_id: "gv-3", ten_de_tai: "Phát triển dashboard giám sát SLA dịch vụ ngân hàng số", don_vi_thuc_tap_id: "dv-4", trang_thai_du_thi: "binh_thuong", diem_gvhd: 8.0, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-05", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235105", nhom_de_tai_id: "nh-tt-03", lan_thu: 1, gvhd_id: "gv-5", ten_de_tai: "Kiểm thử tự động ứng dụng Web bằng Playwright & CI/CD", don_vi_thuc_tap_id: "dv-5", trang_thai_du_thi: "binh_thuong", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-06", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235106", nhom_de_tai_id: "nh-tt-03", lan_thu: 1, gvhd_id: "gv-5", ten_de_tai: "Kiểm thử tự động ứng dụng Web bằng Playwright & CI/CD", don_vi_thuc_tap_id: "dv-5", trang_thai_du_thi: "binh_thuong", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-07", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235107", nhom_de_tai_id: "nh-tt-04", lan_thu: 1, gvhd_id: "gv-6", ten_de_tai: "Ứng dụng Flutter hỗ trợ đặt lịch khám phòng mạch", don_vi_thuc_tap_id: "dv-5", trang_thai_du_thi: "binh_thuong", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-08", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235108", nhom_de_tai_id: "nh-tt-04", lan_thu: 1, gvhd_id: "gv-6", ten_de_tai: "Ứng dụng Flutter hỗ trợ đặt lịch khám phòng mạch", don_vi_thuc_tap_id: "dv-5", trang_thai_du_thi: "binh_thuong", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-09", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235109", nhom_de_tai_id: "nh-tt-05", lan_thu: 1, gvhd_id: "gv-7", ten_de_tai: "Thiết kế mô-đun quản lý kho trên ERP Odoo", don_vi_thuc_tap_id: "dv-6", trang_thai_du_thi: "binh_thuong", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-10", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235110", nhom_de_tai_id: "nh-tt-05", lan_thu: 1, gvhd_id: "gv-7", ten_de_tai: "Thiết kế mô-đun quản lý kho trên ERP Odoo", don_vi_thuc_tap_id: "dv-6", trang_thai_du_thi: "binh_thuong", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-11", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235111", nhom_de_tai_id: "nh-tt-06", lan_thu: 1, gvhd_id: "gv-1", ten_de_tai: "Nghiên cứu fine-tune mô hình LLM nhỏ tại AI & Data Lab", don_vi_thuc_tap_id: "dv-1", trang_thai_du_thi: "binh_thuong", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-12", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235112", nhom_de_tai_id: "nh-tt-06", lan_thu: 1, gvhd_id: "gv-1", ten_de_tai: "Nghiên cứu fine-tune mô hình LLM nhỏ tại AI & Data Lab", don_vi_thuc_tap_id: "dv-1", trang_thai_du_thi: "binh_thuong", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-13", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235113", nhom_de_tai_id: "nh-tt-07", lan_thu: 1, gvhd_id: "gv-2", ten_de_tai: "Triển khai mạng cảm biến nông nghiệp tại IoT Lab", don_vi_thuc_tap_id: "dv-2", trang_thai_du_thi: "binh_thuong", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-14", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235114", nhom_de_tai_id: "nh-tt-07", lan_thu: 1, gvhd_id: "gv-2", ten_de_tai: "Triển khai mạng cảm biến nông nghiệp tại IoT Lab", don_vi_thuc_tap_id: "dv-2", trang_thai_du_thi: "binh_thuong", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-15", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235115", nhom_de_tai_id: "nh-tt-08", lan_thu: 1, gvhd_id: "gv-8", ten_de_tai: "Tối ưu truy vấn PostgreSQL cho hệ thống đặt vé", don_vi_thuc_tap_id: "dv-4", trang_thai_du_thi: "binh_thuong", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-16", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235116", nhom_de_tai_id: "nh-tt-09", lan_thu: 1, gvhd_id: "gv-10", ten_de_tai: "Xây dựng API Gateway và Rate Limiter với Go", don_vi_thuc_tap_id: "dv-3", trang_thai_du_thi: "binh_thuong", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-17", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235117", nhom_de_tai_id: "nh-tt-10", lan_thu: 1, gvhd_id: "gv-9", ten_de_tai: "Phân tích cảm xúc bình luận khách hàng thương mại điện tử", don_vi_thuc_tap_id: "dv-1", trang_thai_du_thi: "binh_thuong", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
    { id: "lr-tt-18", dot_id: "dot-tt-12-2026", sinh_vien_mssv: "235118", nhom_de_tai_id: "nh-tt-11", lan_thu: 1, gvhd_id: "gv-11", ten_de_tai: "Triển khai giám sát Kubernetes bằng Prometheus & Grafana", don_vi_thuc_tap_id: "dv-6", trang_thai_du_thi: "binh_thuong", diem_gvhd: null, diem_hd_nhap_tay: null, dac_cach_diem_quy_doi: null },
  ],

  diem_thanh_vien_hds: [
    // N01 (lr-tn-01, lr-tn-02)
    { id: "dtv-1", luot_id: "lr-tn-01", thanh_vien_id: "tv-tn-1", diem: 8.5, chi_tiet_rubric: makeRubricDetail(8.5), nguon_nhap: "thu_ky", updated_at: "2026-05-22T09:15:00Z" },
    { id: "dtv-2", luot_id: "lr-tn-01", thanh_vien_id: "tv-tn-2", diem: 8.0, chi_tiet_rubric: makeRubricDetail(8.0), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T09:16:00Z" },
    { id: "dtv-3", luot_id: "lr-tn-01", thanh_vien_id: "tv-tn-3", diem: 8.5, chi_tiet_rubric: makeRubricDetail(8.5), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T09:16:30Z" },
    { id: "dtv-4", luot_id: "lr-tn-02", thanh_vien_id: "tv-tn-1", diem: 8.0, chi_tiet_rubric: makeRubricDetail(8.0), nguon_nhap: "thu_ky", updated_at: "2026-05-22T09:17:00Z" },
    { id: "dtv-5", luot_id: "lr-tn-02", thanh_vien_id: "tv-tn-2", diem: 8.0, chi_tiet_rubric: makeRubricDetail(8.0), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T09:17:10Z" },
    { id: "dtv-6", luot_id: "lr-tn-02", thanh_vien_id: "tv-tn-3", diem: 8.2, chi_tiet_rubric: makeRubricDetail(8.2), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T09:17:30Z" },
    // N02 (lr-tn-03, lr-tn-04)
    { id: "dtv-7", luot_id: "lr-tn-03", thanh_vien_id: "tv-tn-1", diem: 9.0, chi_tiet_rubric: makeRubricDetail(9.0), nguon_nhap: "thu_ky", updated_at: "2026-05-22T09:40:00Z" },
    { id: "dtv-8", luot_id: "lr-tn-03", thanh_vien_id: "tv-tn-2", diem: 8.8, chi_tiet_rubric: makeRubricDetail(8.8), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T09:40:20Z" },
    { id: "dtv-9", luot_id: "lr-tn-03", thanh_vien_id: "tv-tn-3", diem: 9.2, chi_tiet_rubric: makeRubricDetail(9.2), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T09:41:00Z" },
    { id: "dtv-10", luot_id: "lr-tn-04", thanh_vien_id: "tv-tn-1", diem: 8.0, chi_tiet_rubric: makeRubricDetail(8.0), nguon_nhap: "thu_ky", updated_at: "2026-05-22T09:42:00Z" },
    { id: "dtv-11", luot_id: "lr-tn-04", thanh_vien_id: "tv-tn-2", diem: 7.8, chi_tiet_rubric: makeRubricDetail(7.8), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T09:42:10Z" },
    { id: "dtv-12", luot_id: "lr-tn-04", thanh_vien_id: "tv-tn-3", diem: 8.0, chi_tiet_rubric: makeRubricDetail(8.0), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T09:42:20Z" },
    // N03 edge case lr-tn-05: 5.0, 5.0, 4.8 -> avg 4.9333 -> 5.0*0.3 + 4.9333*0.7 = 4.9533 -> 5.0 (DAT)!
    { id: "dtv-13", luot_id: "lr-tn-05", thanh_vien_id: "tv-tn-1", diem: 5.0, chi_tiet_rubric: makeRubricDetail(5.0), nguon_nhap: "thu_ky", updated_at: "2026-05-22T10:10:00Z" },
    { id: "dtv-14", luot_id: "lr-tn-05", thanh_vien_id: "tv-tn-2", diem: 5.0, chi_tiet_rubric: makeRubricDetail(5.0), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T10:10:10Z" },
    { id: "dtv-15", luot_id: "lr-tn-05", thanh_vien_id: "tv-tn-3", diem: 4.8, chi_tiet_rubric: makeRubricDetail(4.8), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T10:10:20Z" },
    { id: "dtv-16", luot_id: "lr-tn-06", thanh_vien_id: "tv-tn-1", diem: 7.5, chi_tiet_rubric: makeRubricDetail(7.5), nguon_nhap: "thu_ky", updated_at: "2026-05-22T10:11:00Z" },
    { id: "dtv-17", luot_id: "lr-tn-06", thanh_vien_id: "tv-tn-2", diem: 7.5, chi_tiet_rubric: makeRubricDetail(7.5), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T10:11:10Z" },
    { id: "dtv-18", luot_id: "lr-tn-06", thanh_vien_id: "tv-tn-3", diem: 7.8, chi_tiet_rubric: makeRubricDetail(7.8), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T10:11:20Z" },
    // CN04 large spread Δ = 2.5 (> 2.0 warning!)
    { id: "dtv-19", luot_id: "lr-tn-07", thanh_vien_id: "tv-tn-1", diem: 8.5, chi_tiet_rubric: makeRubricDetail(8.5), nguon_nhap: "thu_ky", updated_at: "2026-05-22T10:35:00Z" },
    { id: "dtv-20", luot_id: "lr-tn-07", thanh_vien_id: "tv-tn-2", diem: 7.0, chi_tiet_rubric: makeRubricDetail(7.0), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T10:35:15Z" },
    { id: "dtv-21", luot_id: "lr-tn-07", thanh_vien_id: "tv-tn-3", diem: 6.0, chi_tiet_rubric: makeRubricDetail(6.0), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T10:35:30Z" },
    // N05 & CN06
    { id: "dtv-22", luot_id: "lr-tn-08", thanh_vien_id: "tv-tn-1", diem: 7.8, chi_tiet_rubric: makeRubricDetail(7.8), nguon_nhap: "thu_ky", updated_at: "2026-05-22T10:55:00Z" },
    { id: "dtv-23", luot_id: "lr-tn-08", thanh_vien_id: "tv-tn-2", diem: 8.0, chi_tiet_rubric: makeRubricDetail(8.0), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T10:55:20Z" },
    { id: "dtv-24", luot_id: "lr-tn-09", thanh_vien_id: "tv-tn-1", diem: 7.5, chi_tiet_rubric: makeRubricDetail(7.5), nguon_nhap: "thu_ky", updated_at: "2026-05-22T10:56:00Z" },
    { id: "dtv-25", luot_id: "lr-tn-09", thanh_vien_id: "tv-tn-2", diem: 7.5, chi_tiet_rubric: makeRubricDetail(7.5), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T10:56:10Z" },
    { id: "dtv-26", luot_id: "lr-tn-10", thanh_vien_id: "tv-tn-1", diem: 9.0, chi_tiet_rubric: makeRubricDetail(9.0), nguon_nhap: "thu_ky", updated_at: "2026-05-22T11:15:00Z" },
    { id: "dtv-27", luot_id: "lr-tn-10", thanh_vien_id: "tv-tn-2", diem: 8.5, chi_tiet_rubric: makeRubricDetail(8.5), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T11:15:10Z" },
    { id: "dtv-28", luot_id: "lr-tn-10", thanh_vien_id: "tv-tn-3", diem: 8.8, chi_tiet_rubric: makeRubricDetail(8.8), nguon_nhap: "qr_mobile", updated_at: "2026-05-22T11:15:20Z" },
  ],

  nhom_doc_truoc_tvs: [
    { id: "ndt-1", nhom_de_tai_id: "nh-tn-01", giang_vien_id: "gv-1", da_doc: true, ghi_chu: "Hỏi thêm cách xử lý cold-start cho sinh viên năm nhất và tập dữ liệu kiểm thử.", updated_at: "2026-05-20T09:00:00Z" },
    { id: "ndt-2", nhom_de_tai_id: "nh-tn-01", giang_vien_id: "gv-6", da_doc: true, ghi_chu: "Kiểm tra lại độ trễ API gợi ý khi dữ liệu tăng 10 lần.", updated_at: "2026-05-20T14:20:00Z" },
    { id: "ndt-3", nhom_de_tai_id: "nh-tn-02", giang_vien_id: "gv-1", da_doc: true, ghi_chu: "Kiểm tra cơ chế chống ghi đè khi nhiều giảng viên nộp điểm đồng thời.", updated_at: "2026-05-21T08:30:00Z" },
    { id: "ndt-4", nhom_de_tai_id: "nh-tn-04", giang_vien_id: "gv-8", da_doc: true, ghi_chu: "Làm rõ tỷ lệ false positive ở chương 4 và ngưỡng cảnh báo.", updated_at: "2026-05-21T16:10:00Z" },
    { id: "ndt-5", nhom_de_tai_id: "nh-tn-07", giang_vien_id: "gv-2", da_doc: true, ghi_chu: "Xem lại phần thực nghiệm thuật toán tối ưu tuyến giao hàng.", updated_at: "2026-05-21T10:00:00Z" },
  ],

  audit_logs: [
    {
      id: "log-1",
      thoi_gian: "2026-05-28T15:20:00Z",
      actor: "admin@truong.edu.vn",
      hanh_dong: "HOAN_TAT_DOT",
      doi_tuong: "Tốt nghiệp Đợt tháng 05/2026",
      dot_id: "dot-tn-05-2026",
      chi_tiet: "Nhập đủ số QĐ hội đồng (142/QĐ-ĐHCNTT) và QĐ công nhận (189/QĐ-ĐHCNTT).",
    },
    {
      id: "log-2",
      thoi_gian: "2026-12-20T09:00:00Z",
      actor: "giaovu@truong.edu.vn",
      hanh_dong: "IMPORT_EXCEL",
      doi_tuong: "Thực tập Đợt tháng 12/2026",
      dot_id: "dot-tt-12-2026",
      chi_tiet: "Khởi tạo dữ liệu mẫu gồm 11 nhóm/đề tài (18 sinh viên K2023).",
    },
  ],
};
