import {
  GiangVien,
  LuotBaoCao,
  NhomDeTai,
  ThanhVienHoiDong,
  TieuBan,
  VaiTroHD,
} from "@/types";

export interface AutoAssignLecturerConfig {
  soThanhVienMoiTB: number; // 3 or 5
  giuGVDaGan: boolean;
  availableLecturerIds: string[];
}

export interface AutoAssignLecturerProposal {
  tieu_ban_id: string;
  ten_tieu_ban: string;
  members: Array<{
    giang_vien_id: string;
    vai_tro: VaiTroHD;
    kept: boolean;
  }>;
  warnings: string[];
}

export interface AutoAssignLecturerResult {
  proposals: AutoAssignLecturerProposal[];
  loadSummary: Array<{ giang_vien_id: string; ho_ten: string; count: number; roles: VaiTroHD[] }>;
  warnings: string[];
}

function overlaps(a: TieuBan, b: TieuBan): boolean {
  if (!a.ngay_bao_ve || !b.ngay_bao_ve || a.ngay_bao_ve !== b.ngay_bao_ve) return false;
  if (!a.gio_bat_dau || !a.gio_ket_thuc || !b.gio_bat_dau || !b.gio_ket_thuc) return true;
  return a.gio_bat_dau < b.gio_ket_thuc && b.gio_bat_dau < a.gio_ket_thuc;
}

/**
 * Algorithm A: Auto-assign lecturers to subcommittees with exact roles:
 * 1 truong_tieu_ban + 1 thu_ky + remaining thanh_vien.
 * Prevents time-slot overlaps & balances load across lecturers.
 */
export function previewAutoAssignLecturers(
  tieuBans: TieuBan[],
  lecturers: GiangVien[],
  existingMembers: ThanhVienHoiDong[],
  config: AutoAssignLecturerConfig
): AutoAssignLecturerResult {
  const sortedTBs = [...tieuBans].sort((a, b) => a.thu_tu - b.thu_tu);
  const available = lecturers.filter(
    (gv) => gv.dang_hoat_dong && config.availableLecturerIds.includes(gv.id)
  );
  const totalCount = new Map<string, number>();
  const chairCount = new Map<string, number>();
  const secretaryCount = new Map<string, number>();
  const rolesMap = new Map<string, VaiTroHD[]>();
  const assignedPerTB = new Map<string, Array<{ giang_vien_id: string; vai_tro: VaiTroHD; kept: boolean }>>();

  for (const gv of lecturers) {
    totalCount.set(gv.id, 0);
    chairCount.set(gv.id, 0);
    secretaryCount.set(gv.id, 0);
    rolesMap.set(gv.id, []);
  }

  // Keep existing members if configured
  for (const tb of sortedTBs) {
    if (config.giuGVDaGan) {
      const kept = existingMembers
        .filter((m) => m.tieu_ban_id === tb.id)
        .map((m) => ({ giang_vien_id: m.giang_vien_id, vai_tro: m.vai_tro, kept: true }));
      assignedPerTB.set(tb.id, kept);
      for (const m of kept) {
        totalCount.set(m.giang_vien_id, (totalCount.get(m.giang_vien_id) || 0) + 1);
        if (m.vai_tro === "truong_tieu_ban")
          chairCount.set(m.giang_vien_id, (chairCount.get(m.giang_vien_id) || 0) + 1);
        if (m.vai_tro === "thu_ky")
          secretaryCount.set(m.giang_vien_id, (secretaryCount.get(m.giang_vien_id) || 0) + 1);
        rolesMap.get(m.giang_vien_id)?.push(m.vai_tro);
      }
    } else {
      assignedPerTB.set(tb.id, []);
    }
  }

  const hasOverlapWithAssigned = (gvId: string, tb: TieuBan): boolean => {
    for (const other of sortedTBs) {
      if (other.id === tb.id) continue;
      if (!overlaps(tb, other)) continue;
      const otherList = assignedPerTB.get(other.id) || [];
      if (otherList.some((m) => m.giang_vien_id === gvId)) return true;
    }
    return false;
  };

  const globalWarnings: string[] = [];
  const proposals: AutoAssignLecturerProposal[] = [];

  for (const tb of sortedTBs) {
    const list = assignedPerTB.get(tb.id) || [];
    const tbWarnings: string[] = [];
    const usedIds = () => new Set(list.map((m) => m.giang_vien_id));

    // 1. Truong tieu ban
    if (!list.some((m) => m.vai_tro === "truong_tieu_ban")) {
      const candidates = available
        .filter((gv) => gv.co_the_lam_truong_tb && !usedIds().has(gv.id) && !hasOverlapWithAssigned(gv.id, tb))
        .sort((a, b) => {
          const cDiff = (chairCount.get(a.id) || 0) - (chairCount.get(b.id) || 0);
          if (cDiff !== 0) return cDiff;
          return (totalCount.get(a.id) || 0) - (totalCount.get(b.id) || 0);
        });
      if (candidates.length > 0) {
        const pick = candidates[0];
        list.push({ giang_vien_id: pick.id, vai_tro: "truong_tieu_ban", kept: false });
        totalCount.set(pick.id, (totalCount.get(pick.id) || 0) + 1);
        chairCount.set(pick.id, (chairCount.get(pick.id) || 0) + 1);
        rolesMap.get(pick.id)?.push("truong_tieu_ban");
      } else {
        tbWarnings.push("Thiếu GV đủ điều kiện làm Trưởng tiểu ban (không trùng lịch).");
      }
    }

    // 2. Thu ky
    if (!list.some((m) => m.vai_tro === "thu_ky")) {
      const candidates = available
        .filter((gv) => gv.co_the_lam_thu_ky && !usedIds().has(gv.id) && !hasOverlapWithAssigned(gv.id, tb))
        .sort((a, b) => {
          const sDiff = (secretaryCount.get(a.id) || 0) - (secretaryCount.get(b.id) || 0);
          if (sDiff !== 0) return sDiff;
          return (totalCount.get(a.id) || 0) - (totalCount.get(b.id) || 0);
        });
      if (candidates.length > 0) {
        const pick = candidates[0];
        list.push({ giang_vien_id: pick.id, vai_tro: "thu_ky", kept: false });
        totalCount.set(pick.id, (totalCount.get(pick.id) || 0) + 1);
        secretaryCount.set(pick.id, (secretaryCount.get(pick.id) || 0) + 1);
        rolesMap.get(pick.id)?.push("thu_ky");
      } else {
        tbWarnings.push("Thiếu GV đủ điều kiện làm Thư ký (không trùng lịch).");
      }
    }

    // 3. Thanh vien
    while (list.length < config.soThanhVienMoiTB) {
      const candidates = available
        .filter((gv) => !usedIds().has(gv.id) && !hasOverlapWithAssigned(gv.id, tb))
        .sort((a, b) => (totalCount.get(a.id) || 0) - (totalCount.get(b.id) || 0));
      if (candidates.length === 0) {
        tbWarnings.push(
          `Không đủ GV không trùng lịch để đạt ${config.soThanhVienMoiTB} thành viên (hiện có ${list.length}).`
        );
        break;
      }
      const pick = candidates[0];
      list.push({ giang_vien_id: pick.id, vai_tro: "thanh_vien", kept: false });
      totalCount.set(pick.id, (totalCount.get(pick.id) || 0) + 1);
      rolesMap.get(pick.id)?.push("thanh_vien");
    }

    assignedPerTB.set(tb.id, list);
    for (const w of tbWarnings) globalWarnings.push(`${tb.ten_tieu_ban}: ${w}`);
    proposals.push({
      tieu_ban_id: tb.id,
      ten_tieu_ban: tb.ten_tieu_ban,
      members: list,
      warnings: tbWarnings,
    });
  }

  const loadSummary = available
    .filter((gv) => (totalCount.get(gv.id) || 0) > 0)
    .map((gv) => ({
      giang_vien_id: gv.id,
      ho_ten: `${gv.hoc_vi ? gv.hoc_vi + ". " : ""}${gv.ho_ten}`,
      count: totalCount.get(gv.id) || 0,
      roles: rolesMap.get(gv.id) || [],
    }))
    .sort((a, b) => b.count - a.count);

  return { proposals, loadSummary, warnings: globalWarnings };
}

export interface AutoAssignGroupConfig {
  tranhGVHDChamNhomMinh: boolean;
  boQuaNhomChiDacCach: boolean;
  giuNhomDaGan: boolean;
  gomTheoTuKhoa: boolean;
}

export interface AutoAssignGroupResult {
  assignments: Array<{
    nhom_de_tai_id: string;
    ma_nhom: string;
    ten_de_tai: string;
    member_count: number;
    tieu_ban_id: string | null;
    tieu_ban_name: string;
    conflict: boolean;
    reason?: string;
  }>;
  tbSummary: Array<{
    tieu_ban_id: string;
    ten_tieu_ban: string;
    groupCount: number;
    studentCount: number;
    conflictCount: number;
  }>;
  skippedGroups: Array<{ ma_nhom: string; reason: string }>;
  warnings: string[];
}

/**
 * Algorithm B: Auto-assign nhom_de_tai (group or individual) to subcommittees.
 * Unit is ALWAYS nhom_de_tai so group members are never split.
 */
export function previewAutoAssignGroups(
  tieuBans: TieuBan[],
  thanhViens: ThanhVienHoiDong[],
  nhoms: NhomDeTai[],
  luots: LuotBaoCao[],
  config: AutoAssignGroupConfig
): AutoAssignGroupResult {
  const sortedTBs = [...tieuBans].sort((a, b) => a.thu_tu - b.thu_tu);
  const tbMap = new Map(sortedTBs.map((tb) => [tb.id, tb]));
  const warnings: string[] = [];
  const skippedGroups: Array<{ ma_nhom: string; reason: string }> = [];

  if (sortedTBs.length === 0) {
    return {
      assignments: [],
      tbSummary: [],
      skippedGroups: [],
      warnings: ["Chưa có tiểu ban nào. Hãy tạo ít nhất 1 tiểu ban trước."],
    };
  }

  const groupMembersMap = new Map<string, LuotBaoCao[]>();
  for (const l of luots) {
    if (!l.nhom_de_tai_id) continue;
    const arr = groupMembersMap.get(l.nhom_de_tai_id) || [];
    arr.push(l);
    groupMembersMap.set(l.nhom_de_tai_id, arr);
  }

  const tbMemberGVIds = new Map<string, Set<string>>();
  for (const tb of sortedTBs) {
    tbMemberGVIds.set(
      tb.id,
      new Set(thanhViens.filter((m) => m.tieu_ban_id === tb.id).map((m) => m.giang_vien_id))
    );
  }

  const tbGroupCount = new Map<string, number>();
  const tbStudentCount = new Map<string, number>();
  const tbConflictCount = new Map<string, number>();
  const tbKeywords = new Map<string, Map<string, number>>();
  for (const tb of sortedTBs) {
    tbGroupCount.set(tb.id, 0);
    tbStudentCount.set(tb.id, 0);
    tbConflictCount.set(tb.id, 0);
    tbKeywords.set(tb.id, new Map());
  }

  const toAssign: NhomDeTai[] = [];
  const assignments: AutoAssignGroupResult["assignments"] = [];

  for (const n of nhoms) {
    const members = groupMembersMap.get(n.id) || [];
    const activeMembers = members.filter((m) => m.trang_thai_du_thi !== "hoan_rut");
    if (activeMembers.length === 0) {
      skippedGroups.push({ ma_nhom: n.ma_nhom, reason: "Không có SV dự thi (hoặc đã hoãn/rút)" });
      continue;
    }
    const onlyExempt = activeMembers.every((m) => m.trang_thai_du_thi === "dac_cach");
    if (config.boQuaNhomChiDacCach && onlyExempt) {
      skippedGroups.push({ ma_nhom: n.ma_nhom, reason: "Nhóm chỉ gồm SV đặc cách" });
      continue;
    }

    if (config.giuNhomDaGan && n.tieu_ban_id && tbMap.has(n.tieu_ban_id)) {
      const tb = tbMap.get(n.tieu_ban_id)!;
      const isConflict =
        config.tranhGVHDChamNhomMinh &&
        Boolean(n.gvhd_id && tbMemberGVIds.get(tb.id)?.has(n.gvhd_id));
      tbGroupCount.set(tb.id, (tbGroupCount.get(tb.id) || 0) + 1);
      tbStudentCount.set(tb.id, (tbStudentCount.get(tb.id) || 0) + activeMembers.length);
      if (isConflict) tbConflictCount.set(tb.id, (tbConflictCount.get(tb.id) || 0) + 1);
      for (const kw of n.tu_khoa || []) {
        const kwMap = tbKeywords.get(tb.id)!;
        kwMap.set(kw, (kwMap.get(kw) || 0) + 1);
      }
      assignments.push({
        nhom_de_tai_id: n.id,
        ma_nhom: n.ma_nhom,
        ten_de_tai: n.ten_de_tai,
        member_count: activeMembers.length,
        tieu_ban_id: tb.id,
        tieu_ban_name: tb.ten_tieu_ban,
        conflict: isConflict,
        reason: isConflict ? "Giữ nguyên (GVHD trùng tiểu ban)" : "Giữ nguyên đã gán",
      });
    } else {
      toAssign.push(n);
    }
  }

  // MRV sort: larger groups first, then groups whose GVHD sits in more subcommittees
  const gvhdSeatCount = (gvId?: string) => {
    if (!gvId) return 0;
    let c = 0;
    for (const tb of sortedTBs) {
      if (tbMemberGVIds.get(tb.id)?.has(gvId)) c++;
    }
    return c;
  };

  toAssign.sort((a, b) => {
    const sizeA = (groupMembersMap.get(a.id) || []).filter((m) => m.trang_thai_du_thi !== "hoan_rut").length;
    const sizeB = (groupMembersMap.get(b.id) || []).filter((m) => m.trang_thai_du_thi !== "hoan_rut").length;
    if (sizeB !== sizeA) return sizeB - sizeA;
    return gvhdSeatCount(b.gvhd_id) - gvhdSeatCount(a.gvhd_id);
  });

  for (const n of toAssign) {
    const activeCount = (groupMembersMap.get(n.id) || []).filter(
      (m) => m.trang_thai_du_thi !== "hoan_rut"
    ).length;

    const conflictFree = config.tranhGVHDChamNhomMinh
      ? sortedTBs.filter((tb) => !n.gvhd_id || !tbMemberGVIds.get(tb.id)?.has(n.gvhd_id))
      : sortedTBs;

    const pool = conflictFree.length > 0 ? conflictFree : sortedTBs;
    const forcedConflict = config.tranhGVHDChamNhomMinh && conflictFree.length === 0;

    // Score each candidate subcommittee (lower is better)
    const chosen = [...pool].sort((a, b) => {
      let scoreA = (tbStudentCount.get(a.id) || 0) * 1.2 + (tbGroupCount.get(a.id) || 0) * 0.8;
      let scoreB = (tbStudentCount.get(b.id) || 0) * 1.2 + (tbGroupCount.get(b.id) || 0) * 0.8;

      if (config.gomTheoTuKhoa && (n.tu_khoa || []).length > 0) {
        const kwA = tbKeywords.get(a.id)!;
        const kwB = tbKeywords.get(b.id)!;
        const matchA = n.tu_khoa.reduce((acc, k) => acc + (kwA.get(k) || 0), 0);
        const matchB = n.tu_khoa.reduce((acc, k) => acc + (kwB.get(k) || 0), 0);
        scoreA -= matchA * 0.9;
        scoreB -= matchB * 0.9;
      }

      if (scoreA !== scoreB) return scoreA - scoreB;
      return a.thu_tu - b.thu_tu;
    })[0];

    tbGroupCount.set(chosen.id, (tbGroupCount.get(chosen.id) || 0) + 1);
    tbStudentCount.set(chosen.id, (tbStudentCount.get(chosen.id) || 0) + activeCount);
    if (forcedConflict) {
      tbConflictCount.set(chosen.id, (tbConflictCount.get(chosen.id) || 0) + 1);
      warnings.push(
        `Nhóm ${n.ma_nhom}: không có tiểu ban nào tránh được GVHD (đã gán tạm ${chosen.ten_tieu_ban}).`
      );
    }
    for (const kw of n.tu_khoa || []) {
      const kwMap = tbKeywords.get(chosen.id)!;
      kwMap.set(kw, (kwMap.get(kw) || 0) + 1);
    }

    assignments.push({
      nhom_de_tai_id: n.id,
      ma_nhom: n.ma_nhom,
      ten_de_tai: n.ten_de_tai,
      member_count: activeCount,
      tieu_ban_id: chosen.id,
      tieu_ban_name: chosen.ten_tieu_ban,
      conflict: forcedConflict,
      reason: forcedConflict ? "Xung đột bất khả kháng" : "Phân tự động cân bằng",
    });
  }

  const tbSummary = sortedTBs.map((tb) => ({
    tieu_ban_id: tb.id,
    ten_tieu_ban: tb.ten_tieu_ban,
    groupCount: tbGroupCount.get(tb.id) || 0,
    studentCount: tbStudentCount.get(tb.id) || 0,
    conflictCount: tbConflictCount.get(tb.id) || 0,
  }));

  return { assignments, tbSummary, skippedGroups, warnings };
}
