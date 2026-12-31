import {
  BatchProgress,
  CaiDat,
  ComputedLuotScore,
  DiemThanhVienHD,
  DotBaoCao,
  HocPhan,
  LuotBaoCao,
  NhomDeTai,
  SubcommitteeConflict,
  ThanhVienHoiDong,
  TieuBan,
  TrangThaiHocPhanSV,
} from "@/types";

/**
 * Round Half Up (half away from zero for non-negative scores), epsilon-safe.
 * Example: roundHalfUp(4.95, 1) -> 5.0; roundHalfUp(4.953333, 1) -> 5.0
 */
export function roundHalfUp(value: number, decimals = 1): number {
  const factor = Math.pow(10, decimals);
  return Math.floor((value + 1e-9) * factor + 0.5) / factor;
}

export function formatScore(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return value.toFixed(decimals);
}

/**
 * Fixed 2-component grading calculation (GVHD + Hoi dong) for BOTH TT and TN.
 * Priority: hoan_rut -> dac_cach -> vang -> binh_thuong.
 * Exact AVG of member scores is used WITHOUT intermediate rounding.
 */
export function computeLuotResult(
  luot: LuotBaoCao,
  dot: DotBaoCao,
  memberScores: DiemThanhVienHD[],
  fallbackSettings: CaiDat
): ComputedLuotScore {
  const snap = dot.snapshot_cai_dat;
  const diemDat = snap?.diem_dat ?? fallbackSettings.diem_dat ?? 5.0;
  const batDiemLiet =
    snap?.bat_diem_liet_thanh_phan ?? fallbackSettings.bat_diem_liet_thanh_phan ?? false;
  const lietGVHD =
    snap?.nguong_diem_liet_gvhd ?? fallbackSettings.nguong_diem_liet_gvhd ?? 5.0;
  const lietHD =
    snap?.nguong_diem_liet_hd ?? fallbackSettings.nguong_diem_liet_hd ?? 5.0;
  const nguongLechHD =
    snap?.nguong_canh_bao_lech_hd ?? fallbackSettings.nguong_canh_bao_lech_hd ?? 2.0;

  const scoresForLuot = memberScores.filter((m) => m.luot_id === luot.id);
  let diemHDExact: number | null = null;
  let diemHDSource: "thanh_vien" | "nhap_tay" | "none" = "none";
  let chenhLechHD: number | null = null;

  if (scoresForLuot.length > 0) {
    const vals = scoresForLuot.map((s) => s.diem);
    const sum = vals.reduce((acc, v) => acc + v, 0);
    diemHDExact = sum / vals.length; // KHONG lam tron trung gian
    diemHDSource = "thanh_vien";
    chenhLechHD =
      vals.length >= 2 ? roundHalfUp(Math.max(...vals) - Math.min(...vals), 2) : 0;
  } else if (luot.diem_hd_nhap_tay !== null && luot.diem_hd_nhap_tay !== undefined) {
    diemHDExact = luot.diem_hd_nhap_tay;
    diemHDSource = "nhap_tay";
  }

  const canhBaoLechHD =
    chenhLechHD !== null && chenhLechHD > nguongLechHD;

  if (luot.trang_thai_du_thi === "hoan_rut") {
    return {
      diem_hd_exact: diemHDExact,
      diem_hd_source: diemHDSource,
      so_tv_da_cham: scoresForLuot.length,
      chenh_lech_hd: chenhLechHD,
      canh_bao_lech_hd: false,
      diem_tong: null,
      ket_qua: "chua_co",
      cong_thuc_tooltip: "Hoãn / Rút môn: không tính điểm, không tính là lần rớt.",
    };
  }

  if (luot.trang_thai_du_thi === "dac_cach") {
    if (
      luot.dac_cach_diem_quy_doi === null ||
      luot.dac_cach_diem_quy_doi === undefined
    ) {
      return {
        diem_hd_exact: null,
        diem_hd_source: "none",
        so_tv_da_cham: 0,
        chenh_lech_hd: null,
        canh_bao_lech_hd: false,
        diem_tong: null,
        ket_qua: "chua_co",
        cong_thuc_tooltip: "Đặc cách: chưa nhập điểm quy đổi.",
      };
    }
    const finalScore = roundHalfUp(luot.dac_cach_diem_quy_doi, 1);
    const passed = finalScore >= diemDat;
    return {
      diem_hd_exact: null,
      diem_hd_source: "none",
      so_tv_da_cham: 0,
      chenh_lech_hd: null,
      canh_bao_lech_hd: false,
      diem_tong: finalScore,
      ket_qua: passed ? "dat" : "khong_dat",
      ly_do_khong_dat: passed ? undefined : "Điểm quy đổi đặc cách dưới điểm đạt",
      cong_thuc_tooltip: `Đặc cách: lấy điểm quy đổi ${finalScore.toFixed(1)} (${luot.dac_cach_so_qd || "chưa có số QĐ"}).`,
    };
  }

  if (luot.trang_thai_du_thi === "vang") {
    return {
      diem_hd_exact: diemHDExact,
      diem_hd_source: diemHDSource,
      so_tv_da_cham: scoresForLuot.length,
      chenh_lech_hd: chenhLechHD,
      canh_bao_lech_hd: false,
      diem_tong: 0.0,
      ket_qua: "khong_dat",
      ly_do_khong_dat: "Vắng mặt",
      cong_thuc_tooltip: "Vắng mặt: tự động 0.0 điểm (Không đạt).",
    };
  }

  // binh_thuong
  if (luot.diem_gvhd === null || luot.diem_gvhd === undefined || diemHDExact === null) {
    return {
      diem_hd_exact: diemHDExact,
      diem_hd_source: diemHDSource,
      so_tv_da_cham: scoresForLuot.length,
      chenh_lech_hd: chenhLechHD,
      canh_bao_lech_hd: canhBaoLechHD,
      diem_tong: null,
      ket_qua: "chua_co",
      cong_thuc_tooltip: "Chưa đủ 2 đầu điểm (GVHD và Hội đồng).",
    };
  }

  const w1 = dot.trong_so_gvhd / 100;
  const w2 = dot.trong_so_hd / 100;
  const rawTotal = luot.diem_gvhd * w1 + diemHDExact * w2;
  const finalScore = roundHalfUp(rawTotal, 1);

  const hdDisplay =
    diemHDSource === "thanh_vien"
      ? `${diemHDExact.toFixed(4)} (TB ${scoresForLuot.length} TV)`
      : diemHDExact.toFixed(2);
  const formula = `${luot.diem_gvhd.toFixed(1)} × ${dot.trong_so_gvhd}% + ${hdDisplay} × ${dot.trong_so_hd}% = ${rawTotal.toFixed(4)} → ${finalScore.toFixed(1)}`;

  if (batDiemLiet && luot.diem_gvhd < lietGVHD) {
    return {
      diem_hd_exact: diemHDExact,
      diem_hd_source: diemHDSource,
      so_tv_da_cham: scoresForLuot.length,
      chenh_lech_hd: chenhLechHD,
      canh_bao_lech_hd: canhBaoLechHD,
      diem_tong: finalScore,
      ket_qua: "khong_dat",
      ly_do_khong_dat: `Điểm GVHD < ${lietGVHD.toFixed(1)} (ngưỡng liệt)`,
      cong_thuc_tooltip: `${formula} | Liệt GVHD (< ${lietGVHD.toFixed(1)})`,
    };
  }

  if (batDiemLiet && diemHDExact < lietHD) {
    return {
      diem_hd_exact: diemHDExact,
      diem_hd_source: diemHDSource,
      so_tv_da_cham: scoresForLuot.length,
      chenh_lech_hd: chenhLechHD,
      canh_bao_lech_hd: canhBaoLechHD,
      diem_tong: finalScore,
      ket_qua: "khong_dat",
      ly_do_khong_dat: `Điểm Hội đồng < ${lietHD.toFixed(1)} (ngưỡng liệt)`,
      cong_thuc_tooltip: `${formula} | Liệt Hội đồng (< ${lietHD.toFixed(1)})`,
    };
  }

  const passed = finalScore >= diemDat;
  return {
    diem_hd_exact: diemHDExact,
    diem_hd_source: diemHDSource,
    so_tv_da_cham: scoresForLuot.length,
    chenh_lech_hd: chenhLechHD,
    canh_bao_lech_hd: canhBaoLechHD,
    diem_tong: finalScore,
    ket_qua: passed ? "dat" : "khong_dat",
    ly_do_khong_dat: passed ? undefined : `Điểm tổng < ${diemDat.toFixed(1)}`,
    cong_thuc_tooltip: formula,
  };
}

export function computeStudentStatus(
  mssv: string,
  hocPhan: HocPhan,
  allLuots: LuotBaoCao[],
  allDots: DotBaoCao[],
  allMemberScores: DiemThanhVienHD[],
  settings: CaiDat
): {
  status: TrangThaiHocPhanSV;
  so_lan_da_lam: number;
  diem_cao_nhat: number | null;
  diem_gan_nhat: number | null;
  dot_gan_nhat?: DotBaoCao;
} {
  const dotMap = new Map(allDots.map((d) => [d.id, d]));
  const relevant = allLuots
    .filter((l) => l.sinh_vien_mssv === mssv && dotMap.get(l.dot_id)?.hoc_phan === hocPhan)
    .filter((l) => l.trang_thai_du_thi !== "hoan_rut")
    .sort((a, b) => {
      const da = dotMap.get(a.dot_id)!;
      const db = dotMap.get(b.dot_id)!;
      if (db.nam !== da.nam) return db.nam - da.nam;
      if (db.thang !== da.thang) return db.thang - da.thang;
      return b.lan_thu - a.lan_thu;
    });

  if (relevant.length === 0) {
    return {
      status: "chua_lam",
      so_lan_da_lam: 0,
      diem_cao_nhat: null,
      diem_gan_nhat: null,
    };
  }

  let hasPass = false;
  let hasInProgress = false;
  let maxScore: number | null = null;

  const computedList = relevant.map((l) => {
    const dot = dotMap.get(l.dot_id)!;
    const res = computeLuotResult(l, dot, allMemberScores, settings);
    if (res.ket_qua === "dat") hasPass = true;
    if (res.ket_qua === "chua_co") hasInProgress = true;
    if (res.diem_tong !== null) {
      maxScore = maxScore === null ? res.diem_tong : Math.max(maxScore, res.diem_tong);
    }
    return { l, dot, res };
  });

  const latest = computedList[0];
  let status: TrangThaiHocPhanSV = "chua_lam";
  if (hasPass) status = "dat";
  else if (hasInProgress) status = "dang_lam";
  else if (latest.res.ket_qua === "khong_dat") status = "cho_lam_lai";

  return {
    status,
    so_lan_da_lam: relevant.length,
    diem_cao_nhat: maxScore,
    diem_gan_nhat: latest.res.diem_tong,
    dot_gan_nhat: latest.dot,
  };
}

function timesOverlap(a: TieuBan, b: TieuBan): boolean {
  if (!a.ngay_bao_ve || !b.ngay_bao_ve || a.ngay_bao_ve !== b.ngay_bao_ve) return false;
  if (!a.gio_bat_dau || !a.gio_ket_thuc || !b.gio_bat_dau || !b.gio_ket_thuc) return true;
  return a.gio_bat_dau < b.gio_ket_thuc && b.gio_bat_dau < a.gio_ket_thuc;
}

export function detectSubcommitteeConflicts(
  tieuBans: TieuBan[],
  thanhViens: ThanhVienHoiDong[],
  nhoms: NhomDeTai[],
  avoidGVHDConflict = true
): SubcommitteeConflict[] {
  const conflicts: SubcommitteeConflict[] = [];
  const tbMap = new Map(tieuBans.map((tb) => [tb.id, tb]));

  // 1. GV time-slot overlap across subcommittees
  for (let i = 0; i < tieuBans.length; i++) {
    for (let j = i + 1; j < tieuBans.length; j++) {
      const a = tieuBans[i];
      const b = tieuBans[j];
      if (!timesOverlap(a, b)) continue;
      const memA = thanhViens.filter((m) => m.tieu_ban_id === a.id);
      const memBIds = new Set(
        thanhViens.filter((m) => m.tieu_ban_id === b.id).map((m) => m.giang_vien_id)
      );
      for (const m of memA) {
        if (memBIds.has(m.giang_vien_id)) {
          conflicts.push({
            type: "trung_lich_gv",
            tieu_ban_id: a.id,
            tieu_ban_name: a.ten_tieu_ban,
            giang_vien_id: m.giang_vien_id,
            message: `${m.snapshot_hoc_vi ? m.snapshot_hoc_vi + ". " : ""}${m.snapshot_ho_ten} trùng lịch giữa ${a.ten_tieu_ban} và ${b.ten_tieu_ban}`,
          });
        }
      }
    }
  }

  // 2. GVHD sitting in same subcommittee as their own group
  if (avoidGVHDConflict) {
    for (const nhom of nhoms) {
      if (!nhom.tieu_ban_id || !nhom.gvhd_id) continue;
      const tb = tbMap.get(nhom.tieu_ban_id);
      if (!tb) continue;
      const sameMember = thanhViens.find(
        (m) => m.tieu_ban_id === nhom.tieu_ban_id && m.giang_vien_id === nhom.gvhd_id
      );
      if (sameMember) {
        conflicts.push({
          type: "gvhd_cham_nhom_minh",
          tieu_ban_id: tb.id,
          tieu_ban_name: tb.ten_tieu_ban,
          giang_vien_id: nhom.gvhd_id,
          nhom_de_tai_id: nhom.id,
          message: `GVHD ${sameMember.snapshot_ho_ten} ngồi ${tb.ten_tieu_ban} chấm chính nhóm ${nhom.ma_nhom}`,
        });
      }
    }
  }

  return conflicts;
}

export function computeBatchProgress(
  dot: DotBaoCao,
  allNhoms: NhomDeTai[],
  allLuots: LuotBaoCao[],
  allTieuBans: TieuBan[],
  allThanhViens: ThanhVienHoiDong[],
  allMemberScores: DiemThanhVienHD[],
  settings: CaiDat
): BatchProgress {
  const nhoms = allNhoms.filter((n) => n.dot_id === dot.id);
  const luots = allLuots.filter((l) => l.dot_id === dot.id);
  const tieuBans = allTieuBans.filter((tb) => tb.dot_id === dot.id);
  const tbIds = new Set(tieuBans.map((tb) => tb.id));
  const thanhViens = allThanhViens.filter((tv) => tbIds.has(tv.tieu_ban_id));

  const soNhomCoDrive = nhoms.filter((n) => (n.link_drive_thu_muc || "").trim() !== "").length;
  const soNhomChuaGanTB = nhoms.filter((n) => !n.tieu_ban_id).length;

  let svBT = 0;
  let svBTDaCham = 0;
  let svDC = 0;
  let svDCHopLe = 0;
  let svVang = 0;
  let svHR = 0;
  let svDat = 0;
  let svKhongDat = 0;
  let svCanhBaoLech = 0;

  for (const l of luots) {
    const res = computeLuotResult(l, dot, allMemberScores, settings);
    if (res.ket_qua === "dat") svDat++;
    if (res.ket_qua === "khong_dat") svKhongDat++;
    if (res.canh_bao_lech_hd) svCanhBaoLech++;

    if (l.trang_thai_du_thi === "binh_thuong") {
      svBT++;
      if (res.ket_qua !== "chua_co") svBTDaCham++;
    } else if (l.trang_thai_du_thi === "dac_cach") {
      svDC++;
      if ((l.dac_cach_so_qd || "").trim() !== "" && l.dac_cach_diem_quy_doi !== null) {
        svDCHopLe++;
      }
    } else if (l.trang_thai_du_thi === "vang") {
      svVang++;
    } else if (l.trang_thai_du_thi === "hoan_rut") {
      svHR++;
    }
  }

  const conflicts = detectSubcommitteeConflicts(
    tieuBans,
    thanhViens,
    nhoms,
    dot.cau_hinh_phan_tu_dong?.tranh_gvhd_cham_nhom_minh ?? true
  );

  const b1_ok = luots.length >= 1;
  const b2_ok =
    tieuBans.length >= 1 &&
    thanhViens.length >= 1 &&
    tieuBans.every((tb) => thanhViens.some((tv) => tv.tieu_ban_id === tb.id)) &&
    luots.filter((l) => l.trang_thai_du_thi === "binh_thuong" && !l.tieu_ban_id).length === 0;
  const b3_ok = luots.length >= 1 && svBTDaCham === svBT;
  const b4_ok = svDCHopLe === svDC;
  const b5_ok =
    Boolean(dot.so_qd_hoi_dong?.trim()) &&
    Boolean(dot.ngay_qd_hoi_dong) &&
    Boolean(dot.so_qd_cong_nhan?.trim()) &&
    Boolean(dot.ngay_qd_cong_nhan);
  const b6_ok = dot.trang_thai === "da_khoa";

  return {
    dot_id: dot.id,
    tong_sv: luots.length,
    so_nhom: nhoms.length,
    so_nhom_co_drive: soNhomCoDrive,
    so_nhom_chua_gan_tb: soNhomChuaGanTB,
    so_tieu_ban: tieuBans.length,
    so_thanh_vien_hd: thanhViens.length,
    sv_binh_thuong: svBT,
    sv_binh_thuong_da_cham: svBTDaCham,
    sv_dac_cach: svDC,
    sv_dac_cach_hop_le: svDCHopLe,
    sv_vang: svVang,
    sv_hoan_rut: svHR,
    sv_dat: svDat,
    sv_khong_dat: svKhongDat,
    sv_canh_bao_lech_hd: svCanhBaoLech,
    b1_ok,
    b2_ok,
    b3_ok,
    b4_ok,
    b5_ok,
    b6_ok,
    so_xung_dot_tb: conflicts.length,
  };
}
