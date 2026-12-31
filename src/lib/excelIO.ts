import * as XLSX from "xlsx";
import {
  CaiDat,
  DiemThanhVienHD,
  DonViThucTap,
  DotBaoCao,
  GiangVien,
  LuotBaoCao,
  NhomDeTai,
  SinhVien,
  ThanhVienHoiDong,
  TieuBan,
  formatGVName,
  normalizeVietnamese,
} from "@/types";
import { computeLuotResult, computeStudentStatus } from "./scoring";

export interface ParsedImportRow {
  rowNumber: number;
  ma_nhom_raw: string;
  ma_nhom_resolved: string;
  hinh_thuc: "ca_nhan" | "nhom";
  mssv: string;
  ho_ten: string;
  lop: string;
  khoa_hoc: string;
  ten_de_tai: string;
  gvhd_raw: string;
  gvhd_id?: string;
  gvhd_match_type: "exact" | "fuzzy" | "missing" | "none";
  link_drive_thu_muc: string;
  drive_valid: boolean;
  don_vi_thuc_tap_raw: string;
  don_vi_thuc_tap_id?: string;
  student_exists: boolean;
  is_duplicate_in_batch: boolean;
  missing_tt_prereq: boolean;
  errors: string[];
  warnings: string[];
}

export interface ParsedImportResult {
  rows: ParsedImportRow[];
  groupCount: number;
  individualCount: number;
  errorCount: number;
  warningCount: number;
}

export function isValidDriveOrHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true; // optional field (flagged as warning separately)
  try {
    const u = new URL(trimmed);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function downloadAssignmentTemplateXlsx(
  lecturers: GiangVien[],
  dotName = "Dot_Bao_Cao"
) {
  const wb = XLSX.utils.book_new();
  const sampleRows = [
    {
      ma_nhom: "N90",
      mssv: "235119",
      ho_ten: "Nguyễn Minh Khoa",
      lop: "CNTT23B",
      khoa_hoc: "K2023",
      ten_de_tai: "Xây dựng hệ thống theo dõi năng lượng mặt trời IoT",
      gvhd: lecturers[0]?.ma_gv || "GV01",
      link_drive_thu_muc: "https://drive.google.com/drive/folders/sample-N90",
      don_vi_thuc_tap: "IoT & Embedded Systems Lab (Khoa)",
    },
    {
      ma_nhom: "N90",
      mssv: "235120",
      ho_ten: "Trần Gia Linh",
      lop: "CNTT23B",
      khoa_hoc: "K2023",
      ten_de_tai: "Xây dựng hệ thống theo dõi năng lượng mặt trời IoT",
      gvhd: lecturers[0]?.ma_gv || "GV01",
      link_drive_thu_muc: "https://drive.google.com/drive/folders/sample-N90",
      don_vi_thuc_tap: "IoT & Embedded Systems Lab (Khoa)",
    },
    {
      ma_nhom: "",
      mssv: "235121",
      ho_ten: "Lê Hoàng Long",
      lop: "CNTT23B",
      khoa_hoc: "K2023",
      ten_de_tai: "Phân tích log hệ thống Kubernetes bằng ClickHouse",
      gvhd: lecturers[2]?.ho_ten || "Lê Hoàng Cường",
      link_drive_thu_muc: "https://drive.google.com/drive/folders/sample-235121",
      don_vi_thuc_tap: "VNG Corporation",
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws["!cols"] = [
    { wch: 12 },
    { wch: 12 },
    { wch: 24 },
    { wch: 12 },
    { wch: 10 },
    { wch: 46 },
    { wch: 22 },
    { wch: 46 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, "Mau_Import_DeTai");

  const guide = [
    { Cot: "ma_nhom", Y_nghia: "Mã nhóm (VD: N90). Các dòng cùng mã tự động gom chung 1 nhóm đề tài. Để trống = Cá nhân." },
    { Cot: "mssv", Y_nghia: "Bắt buộc. Mã số sinh viên." },
    { Cot: "ho_ten / lop / khoa_hoc", Y_nghia: "Tùy chọn nếu SV đã có trong hệ thống; dùng để tạo nhanh nếu SV mới." },
    { Cot: "ten_de_tai", Y_nghia: "Bắt buộc. Nếu cùng ma_nhom, các dòng phải trùng tên đề tài." },
    { Cot: "gvhd", Y_nghia: "Nhập Mã GV (VD: GV01), email trường hoặc họ tên (hệ thống hỗ trợ khớp mờ)." },
    { Cot: "link_drive_thu_muc", Y_nghia: "Đường dẫn thư mục Google Drive chứa cuốn báo cáo để Hội đồng đọc trước." },
    { Cot: "don_vi_thuc_tap", Y_nghia: "Tùy chọn (áp dụng cho học phần Thực tập)." },
  ];
  const wsGuide = XLSX.utils.json_to_sheet(guide);
  wsGuide["!cols"] = [{ wch: 24 }, { wch: 80 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, "Huong_Dan");

  XLSX.writeFile(wb, `Mau_Phan_Cong_De_Tai_${dotName.replace(/\s+/g, "_")}.xlsx`);
}

function matchLecturer(
  raw: string,
  lecturers: GiangVien[]
): { gv?: GiangVien; type: "exact" | "fuzzy" | "missing" | "none" } {
  const clean = raw.trim();
  if (!clean) return { type: "none" };
  const lower = clean.toLowerCase();
  const exact = lecturers.find(
    (g) =>
      g.ma_gv.toLowerCase() === lower ||
      g.email.toLowerCase() === lower ||
      g.ho_ten.toLowerCase() === lower
  );
  if (exact) return { gv: exact, type: "exact" };

  const norm = normalizeVietnamese(clean);
  const fuzzy = lecturers.find((g) => {
    const gn = normalizeVietnamese(g.ho_ten);
    return gn.includes(norm) || norm.includes(gn) || gn.split(" ").slice(-2).join(" ") === norm;
  });
  if (fuzzy) return { gv: fuzzy, type: "fuzzy" };
  return { type: "missing" };
}

export async function parseAssignmentExcel(
  file: File,
  existingStudents: SinhVien[],
  existingLecturers: GiangVien[],
  existingPartners: DonViThucTap[],
  currentBatchLuots: LuotBaoCao[],
  targetDot: DotBaoCao,
  allDots: DotBaoCao[],
  allLuots: LuotBaoCao[],
  allMemberScores: DiemThanhVienHD[],
  settings: CaiDat
): Promise<ParsedImportResult> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });

  const svMap = new Map(existingStudents.map((s) => [s.mssv.trim(), s]));
  const batchMSSV = new Set(currentBatchLuots.map((l) => l.sinh_vien_mssv));
  const seenInFile = new Set<string>();
  const groupTitles = new Map<string, string>();
  const groupSet = new Set<string>();
  const indivSet = new Set<string>();

  const rows: ParsedImportRow[] = json.map((rawObj, idx) => {
    const get = (keys: string[]) => {
      for (const k of Object.keys(rawObj)) {
        const nk = normalizeVietnamese(k).replace(/\s+/g, "_");
        if (keys.includes(nk)) return String(rawObj[k] ?? "").trim();
      }
      return "";
    };

    const maNhomRaw = get(["ma_nhom", "manhom", "nhom", "group"]);
    const mssv = get(["mssv", "ma_sv", "student_id"]);
    const hoTen = get(["ho_ten", "hoten", "ten_sv", "ho_va_ten"]);
    const lop = get(["lop", "class"]);
    const khoaHoc = get(["khoa_hoc", "khoa", "cohort"]);
    const tenDeTai = get(["ten_de_tai", "de_tai", "topic"]);
    const gvhdRaw = get(["gvhd", "giang_vien_huong_dan", "ma_gv", "supervisor"]);
    const linkDrive = get(["link_drive_thu_muc", "link_drive", "drive", "url_drive"]);
    const dvRaw = get(["don_vi_thuc_tap", "noi_thuc_tap", "lab", "doanh_nghiep"]);

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!mssv) errors.push("Thiếu MSSV");
    if (!tenDeTai) errors.push("Thiếu tên đề tài");
    if (mssv && seenInFile.has(mssv)) errors.push("Trùng MSSV trong file Excel");
    if (mssv) seenInFile.add(mssv);

    const hinhThuc: "ca_nhan" | "nhom" = maNhomRaw ? "nhom" : "ca_nhan";
    const maNhomResolved = maNhomRaw || `CN-${mssv || idx + 1}`;
    if (hinhThuc === "nhom") {
      groupSet.add(maNhomResolved);
      const prevTitle = groupTitles.get(maNhomResolved);
      if (prevTitle && tenDeTai && normalizeVietnamese(prevTitle) !== normalizeVietnamese(tenDeTai)) {
        errors.push(`Tên đề tài lệch trong nhóm ${maNhomResolved}`);
      } else if (tenDeTai) {
        groupTitles.set(maNhomResolved, tenDeTai);
      }
    } else {
      indivSet.add(maNhomResolved);
    }

    const svExists = Boolean(mssv && svMap.has(mssv));
    if (mssv && !svExists) {
      warnings.push("SV chưa có trong danh mục (sẽ tự tạo mới)");
    }

    const match = matchLecturer(gvhdRaw, existingLecturers);
    if (match.type === "fuzzy") warnings.push(`Khớp mờ GVHD → ${formatGVName(match.gv)}`);
    if (match.type === "missing") warnings.push(`Không tìm thấy GVHD "${gvhdRaw}"`);

    const driveValid = isValidDriveOrHttpsUrl(linkDrive);
    if (!driveValid) errors.push("Link Drive không đúng định dạng URL");
    if (!linkDrive) warnings.push("Chưa có link Drive báo cáo");

    const dvMatch = dvRaw
      ? existingPartners.find((p) =>
          normalizeVietnamese(p.ten_don_vi).includes(normalizeVietnamese(dvRaw))
        )
      : undefined;

    const isDupInBatch = Boolean(mssv && batchMSSV.has(mssv));
    if (isDupInBatch) warnings.push("SV đã có trong đợt (sẽ cập nhật)");

    let missingTTPrereq = false;
    if (
      targetDot.hoc_phan === "TN" &&
      mssv &&
      settings.kiem_tra_tien_quyet_tt_truoc_tn !== "khong_kiem_tra"
    ) {
      const ttStatus = computeStudentStatus(mssv, "TT", allLuots, allDots, allMemberScores, settings);
      if (ttStatus.status !== "dat") {
        missingTTPrereq = true;
        if (settings.kiem_tra_tien_quyet_tt_truoc_tn === "chan_cung") {
          errors.push("Chưa Đạt học phần Thực tập (quy chế chặn cứng)");
        } else {
          warnings.push("Chưa Đạt học phần Thực tập");
        }
      }
    }

    return {
      rowNumber: idx + 2,
      ma_nhom_raw: maNhomRaw,
      ma_nhom_resolved: maNhomResolved,
      hinh_thuc: hinhThuc,
      mssv,
      ho_ten: hoTen || (svExists ? `${svMap.get(mssv)!.ho_dem} ${svMap.get(mssv)!.ten}` : ""),
      lop: lop || (svExists ? svMap.get(mssv)!.lop : ""),
      khoa_hoc: khoaHoc || (svExists ? svMap.get(mssv)!.khoa_hoc : ""),
      ten_de_tai: tenDeTai,
      gvhd_raw: gvhdRaw,
      gvhd_id: match.gv?.id,
      gvhd_match_type: match.type,
      link_drive_thu_muc: linkDrive,
      drive_valid: driveValid,
      don_vi_thuc_tap_raw: dvRaw,
      don_vi_thuc_tap_id: dvMatch?.id,
      student_exists: svExists,
      is_duplicate_in_batch: isDupInBatch,
      missing_tt_prereq: missingTTPrereq,
      errors,
      warnings,
    };
  });

  return {
    rows,
    groupCount: groupSet.size,
    individualCount: indivSet.size,
    errorCount: rows.filter((r) => r.errors.length > 0).length,
    warningCount: rows.filter((r) => r.warnings.length > 0).length,
  };
}

export function buildScoreboardWorkbook(
  dot: DotBaoCao,
  nhoms: NhomDeTai[],
  luots: LuotBaoCao[],
  students: SinhVien[],
  lecturers: GiangVien[],
  tieuBans: TieuBan[],
  thanhViens: ThanhVienHoiDong[],
  memberScores: DiemThanhVienHD[],
  settings: CaiDat
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const svMap = new Map(students.map((s) => [s.mssv, s]));
  const gvMap = new Map(lecturers.map((g) => [g.id, g]));
  const nhomMap = new Map(nhoms.map((n) => [n.id, n]));
  const tbMap = new Map(tieuBans.map((t) => [t.id, t]));

  const rows: (string | number | { f: string; v?: number | string })[][] = [
    [dot.ten_dot, "", "", "", "", "", "", "", "", "", ""],
    [
      `Mã môn: ${dot.ma_mon}`,
      "",
      "Trọng số GVHD:",
      dot.trong_so_gvhd / 100,
      "Trọng số HĐ:",
      dot.trong_so_hd / 100,
      "",
      "",
      "",
      "",
      "",
    ],
    [
      "STT",
      "Mã nhóm",
      "MSSV",
      "Họ đệm",
      "Tên",
      "Lớp",
      "Tiểu ban",
      "Tên đề tài",
      "GVHD",
      "Điểm GVHD",
      "Điểm HĐ",
      "Điểm tổng",
      "Kết quả",
      "Ghi chú",
      "Link Drive báo cáo",
    ],
  ];

  const sortedLuots = [...luots]
    .filter((l) => l.dot_id === dot.id && l.trang_thai_du_thi !== "hoan_rut")
    .sort((a, b) => {
      const na = nhomMap.get(a.nhom_de_tai_id || "")?.ma_nhom || "";
      const nb = nhomMap.get(b.nhom_de_tai_id || "")?.ma_nhom || "";
      if (na !== nb) return na.localeCompare(nb);
      const sa = svMap.get(a.sinh_vien_mssv)?.ten || "";
      const sb = svMap.get(b.sinh_vien_mssv)?.ten || "";
      return sa.localeCompare(sb, "vi");
    });

  sortedLuots.forEach((l, idx) => {
    const excelRow = idx + 4;
    const sv = svMap.get(l.sinh_vien_mssv);
    const nhom = l.nhom_de_tai_id ? nhomMap.get(l.nhom_de_tai_id) : undefined;
    const tb = l.tieu_ban_id ? tbMap.get(l.tieu_ban_id) : undefined;
    const gv = l.gvhd_id ? gvMap.get(l.gvhd_id) : undefined;
    const res = computeLuotResult(l, dot, memberScores, settings);

    const isNormal = l.trang_thai_du_thi === "binh_thuong";
    const totalCell =
      isNormal && l.diem_gvhd !== null && res.diem_hd_exact !== null
        ? { f: `ROUND(J${excelRow}*$D$2+K${excelRow}*$F$2,1)`, v: res.diem_tong ?? 0 }
        : res.diem_tong ?? "";

    const kqLabel =
      res.ket_qua === "dat"
        ? "Đạt"
        : res.ket_qua === "khong_dat"
        ? "Không đạt"
        : "Chưa có";
    const kqCell =
      isNormal && l.diem_gvhd !== null && res.diem_hd_exact !== null
        ? { f: `IF(L${excelRow}>=${dot.snapshot_cai_dat.diem_dat},"Đạt","Không đạt")`, v: kqLabel }
        : kqLabel;

    let note = l.ghi_chu || "";
    if (l.trang_thai_du_thi === "dac_cach") {
      note = `Đặc cách theo QĐ số ${l.dac_cach_so_qd || "..."}`;
    } else if (l.trang_thai_du_thi === "vang") {
      note = "Vắng mặt";
    }

    rows.push([
      idx + 1,
      nhom?.ma_nhom || "",
      l.sinh_vien_mssv,
      sv?.ho_dem || "",
      sv?.ten || "",
      sv?.lop || "",
      tb?.ten_tieu_ban || "",
      nhom?.ten_de_tai || l.ten_de_tai || "",
      formatGVName(gv),
      l.diem_gvhd ?? "",
      res.diem_hd_exact !== null ? Number(res.diem_hd_exact.toFixed(4)) : "",
      totalCell,
      kqCell,
      note,
      nhom?.link_drive_thu_muc || "",
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [
    { wch: 5 },
    { wch: 10 },
    { wch: 10 },
    { wch: 18 },
    { wch: 10 },
    { wch: 10 },
    { wch: 12 },
    { wch: 42 },
    { wch: 22 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 12 },
    { wch: 26 },
    { wch: 42 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, "Bang_Diem");

  // Sheet 2: Danh sach ho so doc truoc Drive theo tieu ban
  const reviewRows = nhoms
    .filter((n) => n.dot_id === dot.id)
    .map((n, idx) => {
      const tb = n.tieu_ban_id ? tbMap.get(n.tieu_ban_id) : undefined;
      const gv = n.gvhd_id ? gvMap.get(n.gvhd_id) : undefined;
      const mems = luots
        .filter((l) => l.nhom_de_tai_id === n.id)
        .map((l) => {
          const sv = svMap.get(l.sinh_vien_mssv);
          return `${l.sinh_vien_mssv} - ${sv ? sv.ho_dem + " " + sv.ten : ""}`;
        })
        .join("; ");
      return {
        STT: idx + 1,
        "Tiểu ban": tb?.ten_tieu_ban || "Chưa gán",
        "Mã nhóm": n.ma_nhom,
        "Hình thức": n.hinh_thuc === "nhom" ? "Nhóm" : "Cá nhân",
        "Tên đề tài": n.ten_de_tai,
        "Thành viên": mems,
        GVHD: formatGVName(gv),
        "Link Drive đọc trước": n.link_drive_thu_muc || "Thiếu link",
        "Ghi chú HĐ đọc trước": n.ghi_chu_doc_truoc || "",
      };
    });
  const wsRev = XLSX.utils.json_to_sheet(reviewRows);
  wsRev["!cols"] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 42 },
    { wch: 36 },
    { wch: 22 },
    { wch: 44 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, wsRev, "Ho_So_Doc_Truoc_Drive");

  // Sheet 3: Thanh vien Hoi dong
  const tbIds = new Set(tieuBans.filter((t) => t.dot_id === dot.id).map((t) => t.id));
  const councilRows = thanhViens
    .filter((tv) => tbIds.has(tv.tieu_ban_id))
    .map((tv, idx) => ({
      STT: idx + 1,
      "Tiểu ban": tbMap.get(tv.tieu_ban_id)?.ten_tieu_ban || "",
      "Học vị": tv.snapshot_hoc_vi,
      "Họ tên": tv.snapshot_ho_ten,
      "Chức vụ": tv.snapshot_chuc_vu,
      "Vai trò":
        tv.vai_tro === "truong_tieu_ban"
          ? "Trưởng tiểu ban"
          : tv.vai_tro === "thu_ky"
          ? "Thư ký"
          : tv.vai_tro === "thanh_vien"
          ? "Thành viên"
          : "Phản biện",
    }));
  const wsCouncil = XLSX.utils.json_to_sheet(councilRows);
  wsCouncil["!cols"] = [{ wch: 5 }, { wch: 14 }, { wch: 10 }, { wch: 24 }, { wch: 22 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsCouncil, "Hoi_Dong");

  return wb;
}

export function exportScoreboardXlsx(
  dot: DotBaoCao,
  nhoms: NhomDeTai[],
  luots: LuotBaoCao[],
  students: SinhVien[],
  lecturers: GiangVien[],
  tieuBans: TieuBan[],
  thanhViens: ThanhVienHoiDong[],
  memberScores: DiemThanhVienHD[],
  settings: CaiDat
) {
  const wb = buildScoreboardWorkbook(dot, nhoms, luots, students, lecturers, tieuBans, thanhViens, memberScores, settings);
  XLSX.writeFile(wb, `Bang_Diem_${dot.hoc_phan}_${String(dot.thang).padStart(2, "0")}_${dot.nam}.xlsx`);
}

export function exportSubcommitteeScoreboardXlsx(
  dot: DotBaoCao,
  tieuBan: TieuBan,
  nhoms: NhomDeTai[],
  luots: LuotBaoCao[],
  students: SinhVien[],
  lecturers: GiangVien[],
  thanhViens: ThanhVienHoiDong[],
  memberScores: DiemThanhVienHD[],
  settings: CaiDat
) {
  const wb = XLSX.utils.book_new();
  const svMap = new Map(students.map((s) => [s.mssv, s]));
  const gvMap = new Map(lecturers.map((g) => [g.id, g]));
  const nhomMap = new Map(nhoms.map((n) => [n.id, n]));
  const tbMembers = thanhViens
    .filter((tv) => tv.tieu_ban_id === tieuBan.id)
    .sort((a, b) => a.thu_tu - b.thu_tu);

  const memberHeaders = tbMembers.map((m) => {
    const roleShort =
      m.vai_tro === "truong_tieu_ban"
        ? "Trưởng TB"
        : m.vai_tro === "thu_ky"
        ? "Thư ký"
        : m.vai_tro === "thanh_vien"
        ? "TV"
        : "PB";
    return `${m.snapshot_ho_ten} (${roleShort})`;
  });

  const baseHeaders = ["STT", "Mã nhóm", "MSSV", "Họ đệm", "Tên", "Lớp", "Tên đề tài", "GVHD", "Điểm GVHD"];
  const tailHeaders = ["Điểm HĐ (TB)", "Điểm tổng", "Kết quả", "Ghi chú", "Link Drive báo cáo"];

  const rows: (string | number | { f: string; v?: number | string })[][] = [
    [`${dot.ten_dot} — ${tieuBan.ten_tieu_ban}`, "", "", "", "", "", "", "", ""],
    [
      `Phòng: ${tieuBan.phong || "..."} | Ngày: ${tieuBan.ngay_bao_ve || "..."}`,
      "",
      "Trọng số GVHD:",
      dot.trong_so_gvhd / 100,
      "Trọng số HĐ:",
      dot.trong_so_hd / 100,
    ],
    [...baseHeaders, ...memberHeaders, ...tailHeaders],
  ];

  const colLetter = (index0: number): string => {
    let n = index0;
    let s = "";
    while (n >= 0) {
      s = String.fromCharCode((n % 26) + 65) + s;
      n = Math.floor(n / 26) - 1;
    }
    return s;
  };

  const tbLuots = luots
    .filter((l) => l.dot_id === dot.id && l.tieu_ban_id === tieuBan.id && l.trang_thai_du_thi !== "hoan_rut")
    .sort((a, b) => {
      const na = nhomMap.get(a.nhom_de_tai_id || "")?.ma_nhom || "";
      const nb = nhomMap.get(b.nhom_de_tai_id || "")?.ma_nhom || "";
      if (na !== nb) return na.localeCompare(nb);
      return (svMap.get(a.sinh_vien_mssv)?.ten || "").localeCompare(svMap.get(b.sinh_vien_mssv)?.ten || "", "vi");
    });

  const firstMemColIdx = baseHeaders.length;
  const lastMemColIdx = firstMemColIdx + tbMembers.length - 1;
  const hdAvgColIdx = firstMemColIdx + tbMembers.length;
  const totalColIdx = hdAvgColIdx + 1;
  const gvhdColLetter = colLetter(8);
  const hdAvgColLetter = colLetter(hdAvgColIdx);
  const totalColLetter = colLetter(totalColIdx);

  tbLuots.forEach((l, idx) => {
    const excelRow = idx + 4;
    const sv = svMap.get(l.sinh_vien_mssv);
    const nhom = l.nhom_de_tai_id ? nhomMap.get(l.nhom_de_tai_id) : undefined;
    const gv = l.gvhd_id ? gvMap.get(l.gvhd_id) : undefined;
    const res = computeLuotResult(l, dot, memberScores, settings);
    const isNormal = l.trang_thai_du_thi === "binh_thuong";

    const memVals = tbMembers.map((m) => {
      const found = memberScores.find((d) => d.luot_id === l.id && d.thanh_vien_id === m.id);
      return found ? found.diem : "";
    });

    const hdAvgCell =
      isNormal && res.so_tv_da_cham > 0 && tbMembers.length > 0
        ? {
            f: `AVERAGE(${colLetter(firstMemColIdx)}${excelRow}:${colLetter(lastMemColIdx)}${excelRow})`,
            v: Number((res.diem_hd_exact ?? 0).toFixed(4)),
          }
        : res.diem_hd_exact !== null
        ? Number(res.diem_hd_exact.toFixed(4))
        : "";

    const totalCell =
      isNormal && l.diem_gvhd !== null && res.diem_hd_exact !== null
        ? {
            f: `ROUND(${gvhdColLetter}${excelRow}*$D$2+${hdAvgColLetter}${excelRow}*$F$2,1)`,
            v: res.diem_tong ?? 0,
          }
        : res.diem_tong ?? "";

    const kqLabel =
      res.ket_qua === "dat" ? "Đạt" : res.ket_qua === "khong_dat" ? "Không đạt" : "Chưa có";
    const kqCell =
      isNormal && l.diem_gvhd !== null && res.diem_hd_exact !== null
        ? {
            f: `IF(${totalColLetter}${excelRow}>=${dot.snapshot_cai_dat.diem_dat},"Đạt","Không đạt")`,
            v: kqLabel,
          }
        : kqLabel;

    let note = l.ghi_chu || "";
    if (l.trang_thai_du_thi === "dac_cach") note = `Đặc cách theo QĐ số ${l.dac_cach_so_qd || "..."}`;
    else if (l.trang_thai_du_thi === "vang") note = "Vắng mặt";

    rows.push([
      idx + 1,
      nhom?.ma_nhom || "",
      l.sinh_vien_mssv,
      sv?.ho_dem || "",
      sv?.ten || "",
      sv?.lop || "",
      nhom?.ten_de_tai || l.ten_de_tai || "",
      formatGVName(gv),
      l.diem_gvhd ?? "",
      ...memVals,
      hdAvgCell,
      totalCell,
      kqCell,
      note,
      nhom?.link_drive_thu_muc || "",
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [
    { wch: 5 },
    { wch: 10 },
    { wch: 10 },
    { wch: 18 },
    { wch: 10 },
    { wch: 10 },
    { wch: 40 },
    { wch: 22 },
    { wch: 10 },
    ...tbMembers.map(() => ({ wch: 16 })),
    { wch: 12 },
    { wch: 10 },
    { wch: 12 },
    { wch: 24 },
    { wch: 40 },
  ];
  const safeTB = tieuBan.ten_tieu_ban.replace(/\s+/g, "_");
  XLSX.utils.book_append_sheet(wb, ws, safeTB.slice(0, 31));
  XLSX.writeFile(wb, `Bang_Diem_${dot.hoc_phan}_${safeTB}_${String(dot.thang).padStart(2, "0")}_${dot.nam}.xlsx`);
}

export function exportRemunerationXlsx(
  dots: DotBaoCao[],
  lecturers: GiangVien[],
  luots: LuotBaoCao[],
  tieuBans: TieuBan[],
  thanhViens: ThanhVienHoiDong[],
  settings: CaiDat
) {
  const dm = settings.dinh_muc_thu_lao;
  const dotMap = new Map(dots.map((d) => [d.id, d]));
  const tbMap = new Map(tieuBans.map((tb) => [tb.id, tb]));

  const rows = lecturers.map((gv, idx) => {
    const hdTT = luots.filter(
      (l) => l.gvhd_id === gv.id && l.trang_thai_du_thi !== "hoan_rut" && dotMap.get(l.dot_id)?.hoc_phan === "TT"
    ).length;
    const hdTN = luots.filter(
      (l) => l.gvhd_id === gv.id && l.trang_thai_du_thi !== "hoan_rut" && dotMap.get(l.dot_id)?.hoc_phan === "TN"
    ).length;
    const mySeats = thanhViens.filter((tv) => tv.giang_vien_id === gv.id && tbMap.has(tv.tieu_ban_id));
    const truongTB = mySeats.filter((s) => s.vai_tro === "truong_tieu_ban").length;
    const thuKy = mySeats.filter((s) => s.vai_tro === "thu_ky").length;
    const thanhVien = mySeats.filter((s) => s.vai_tro === "thanh_vien").length;
    const phanBien = mySeats.filter((s) => s.vai_tro === "phan_bien").length;
    const tongTien =
      hdTT * dm.huong_dan_tt +
      hdTN * dm.huong_dan_tn +
      truongTB * dm.truong_tieu_ban +
      thuKy * dm.thu_ky +
      thanhVien * dm.thanh_vien +
      phanBien * dm.phan_bien;

    return {
      STT: idx + 1,
      "Mã GV": gv.ma_gv,
      "Học vị & Họ tên": formatGVName(gv),
      "HD Thực tập (SV)": hdTT,
      "HD Tốt nghiệp (SV)": hdTN,
      "Trưởng tiểu ban": truongTB,
      "Thư ký": thuKy,
      "Thành viên": thanhVien,
      "Phản biện": phanBien,
      "Tổng thù lao (VNĐ)": tongTien,
    };
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [
    { wch: 5 },
    { wch: 8 },
    { wch: 26 },
    { wch: 16 },
    { wch: 18 },
    { wch: 16 },
    { wch: 10 },
    { wch: 12 },
    { wch: 12 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, "Bang_Ke_Thu_Lao");
  XLSX.writeFile(wb, `Bang_Ke_Thu_Lao_GV.xlsx`);
}
