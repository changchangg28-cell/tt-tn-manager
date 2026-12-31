import {
  CaiDat,
  CurrentUser,
  DotBaoCao,
  PermissionMatrix,
  PermissionRoleKey,
  ThanhVienHoiDong,
  TieuBan,
  VAI_TRO_HD_LABEL,
} from "@/types";

export const DEFAULT_PERMISSION_MATRIX: PermissionMatrix = {
  truong_hoi_dong: {
    xuat_file_diem: true,
    xuat_quyet_dinh: true,
    nhap_ho_diem_tb: true,
    quan_ly_dot: true,
    khoa_dot: true,
  },
  truong_tieu_ban: {
    xuat_file_diem: true,
    xuat_quyet_dinh: false,
    nhap_ho_diem_tb: false,
    quan_ly_dot: false,
    khoa_dot: false,
  },
  thu_ky: {
    xuat_file_diem: true,
    xuat_quyet_dinh: false,
    nhap_ho_diem_tb: true,
    quan_ly_dot: false,
    khoa_dot: false,
  },
  thanh_vien: {
    xuat_file_diem: false,
    xuat_quyet_dinh: false,
    nhap_ho_diem_tb: false,
    quan_ly_dot: false,
    khoa_dot: false,
  },
};

export function normalizePermissionMatrix(input?: Partial<PermissionMatrix>): PermissionMatrix {
  return {
    truong_hoi_dong: {
      ...DEFAULT_PERMISSION_MATRIX.truong_hoi_dong,
      ...(input?.truong_hoi_dong || {}),
    },
    truong_tieu_ban: {
      ...DEFAULT_PERMISSION_MATRIX.truong_tieu_ban,
      ...(input?.truong_tieu_ban || {}),
    },
    thu_ky: {
      ...DEFAULT_PERMISSION_MATRIX.thu_ky,
      ...(input?.thu_ky || {}),
    },
    thanh_vien: {
      ...DEFAULT_PERMISSION_MATRIX.thanh_vien,
      ...(input?.thanh_vien || {}),
    },
  };
}

export interface BatchPermissionResult {
  isAdmin: boolean;
  isTruongHoiDong: boolean;
  currentLecturerId: string | null;
  myCouncilEntries: ThanhVienHoiDong[];
  myRoleKeys: PermissionRoleKey[];
  roleBadges: string[];
  visibleTieuBanIds: "all" | Set<string>;
  canViewAllSubcommittees: boolean;
  canManageBatch: boolean;
  canLockBatch: boolean;
  canUnlockBatch: boolean;
  canExportBatchScores: boolean;
  canExportDecisions: boolean;
  canExportSubcommitteeScores: (tieuBanId: string) => boolean;
  canGradeMemberId: (thanhVienId: string) => boolean;
  canEditSubcommitteeNotes: (tieuBanId: string) => boolean;
  hasAnyBatchAccess: boolean;
}

export function resolveSystemPermissions(
  user: CurrentUser,
  dots: DotBaoCao[],
  settings: CaiDat
) {
  const isAdmin = user.mode === "admin";
  const matrix = normalizePermissionMatrix(settings.phan_quyen);
  const isAnyTruongHD =
    user.mode === "lecturer" && dots.some((d) => d.truong_hoi_dong_id === user.giang_vien_id);

  return {
    isAdmin,
    isAnyTruongHD,
    canAccessSettings: isAdmin,
    canCreateBatch: isAdmin || (isAnyTruongHD && matrix.truong_hoi_dong.quan_ly_dot),
    canManageLecturers: isAdmin,
    canExportRemuneration: isAdmin || isAnyTruongHD,
    canViewAnalytics: true,
  };
}

export function resolveBatchPermissions(
  user: CurrentUser,
  dot: DotBaoCao | undefined,
  tieuBans: TieuBan[],
  thanhVienHDs: ThanhVienHoiDong[],
  settings: CaiDat
): BatchPermissionResult {
  const matrix = normalizePermissionMatrix(settings.phan_quyen);
  if (!dot) {
    const isAdmin = user.mode === "admin";
    return {
      isAdmin,
      isTruongHoiDong: false,
      currentLecturerId: user.mode === "lecturer" ? user.giang_vien_id : null,
      myCouncilEntries: [],
      myRoleKeys: [],
      roleBadges: isAdmin ? ["Admin"] : [],
      visibleTieuBanIds: isAdmin ? "all" : new Set<string>(),
      canViewAllSubcommittees: isAdmin,
      canManageBatch: isAdmin,
      canLockBatch: isAdmin,
      canUnlockBatch: isAdmin,
      canExportBatchScores: isAdmin,
      canExportDecisions: isAdmin,
      canExportSubcommitteeScores: () => isAdmin,
      canGradeMemberId: () => isAdmin,
      canEditSubcommitteeNotes: () => isAdmin,
      hasAnyBatchAccess: isAdmin,
    };
  }

  if (user.mode === "admin") {
    return {
      isAdmin: true,
      isTruongHoiDong: false,
      currentLecturerId: null,
      myCouncilEntries: [],
      myRoleKeys: [],
      roleBadges: ["Admin hệ thống"],
      visibleTieuBanIds: "all",
      canViewAllSubcommittees: true,
      canManageBatch: true,
      canLockBatch: true,
      canUnlockBatch: true,
      canExportBatchScores: true,
      canExportDecisions: true,
      canExportSubcommitteeScores: () => true,
      canGradeMemberId: () => true,
      canEditSubcommitteeNotes: () => true,
      hasAnyBatchAccess: true,
    };
  }

  const gvId = user.giang_vien_id;
  const batchTBs = tieuBans.filter((t) => t.dot_id === dot.id);
  const tbMap = new Map(batchTBs.map((t) => [t.id, t]));
  const batchTBIds = new Set(batchTBs.map((t) => t.id));
  const myCouncilEntries = thanhVienHDs.filter(
    (m) => batchTBIds.has(m.tieu_ban_id) && m.giang_vien_id === gvId
  );
  const isTruongHoiDong = dot.truong_hoi_dong_id === gvId;

  const myRoleKeys: PermissionRoleKey[] = [];
  if (isTruongHoiDong) myRoleKeys.push("truong_hoi_dong");
  for (const m of myCouncilEntries) {
    const key: PermissionRoleKey =
      m.vai_tro === "truong_tieu_ban"
        ? "truong_tieu_ban"
        : m.vai_tro === "thu_ky"
        ? "thu_ky"
        : "thanh_vien";
    if (!myRoleKeys.includes(key)) myRoleKeys.push(key);
  }

  const roleBadges: string[] = [];
  if (isTruongHoiDong) roleBadges.push("Trưởng Hội đồng");
  for (const m of myCouncilEntries) {
    const tbName = tbMap.get(m.tieu_ban_id)?.ten_tieu_ban || "TB";
    roleBadges.push(`${VAI_TRO_HD_LABEL[m.vai_tro]} · ${tbName}`);
  }

  const myTBIds = new Set(myCouncilEntries.map((m) => m.tieu_ban_id));
  const hasAnyBatchAccess = isTruongHoiDong || myCouncilEntries.length > 0;

  const visibleTieuBanIds: "all" | Set<string> = isTruongHoiDong ? "all" : myTBIds;

  const canManageBatch = isTruongHoiDong && matrix.truong_hoi_dong.quan_ly_dot;
  const canLockBatch = isTruongHoiDong && matrix.truong_hoi_dong.khoa_dot;
  const canExportBatchScores = isTruongHoiDong && matrix.truong_hoi_dong.xuat_file_diem;
  const canExportDecisions = isTruongHoiDong && matrix.truong_hoi_dong.xuat_quyet_dinh;

  const roleKeyForMember = (vaiTro: ThanhVienHoiDong["vai_tro"]): PermissionRoleKey => {
    if (vaiTro === "truong_tieu_ban") return "truong_tieu_ban";
    if (vaiTro === "thu_ky") return "thu_ky";
    return "thanh_vien";
  };

  const canExportSubcommitteeScores = (tieuBanId: string): boolean => {
    if (isTruongHoiDong && matrix.truong_hoi_dong.xuat_file_diem) return true;
    const mySeatsInTB = myCouncilEntries.filter((m) => m.tieu_ban_id === tieuBanId);
    return mySeatsInTB.some((seat) => matrix[roleKeyForMember(seat.vai_tro)].xuat_file_diem);
  };

  const canGradeMemberId = (thanhVienId: string): boolean => {
    const target = thanhVienHDs.find((m) => m.id === thanhVienId);
    if (!target || !batchTBIds.has(target.tieu_ban_id)) return false;
    // Own seat is always gradable
    if (target.giang_vien_id === gvId) return true;
    // Truong Hoi dong can enter on behalf if enabled
    if (isTruongHoiDong && matrix.truong_hoi_dong.nhap_ho_diem_tb) return true;
    // Other members in the same subcommittee if their role has nhap_ho_diem_tb enabled
    const mySeatsInTB = myCouncilEntries.filter((m) => m.tieu_ban_id === target.tieu_ban_id);
    return mySeatsInTB.some((seat) => matrix[roleKeyForMember(seat.vai_tro)].nhap_ho_diem_tb);
  };

  const canEditSubcommitteeNotes = (tieuBanId: string): boolean => {
    if (isTruongHoiDong) return true;
    return myTBIds.has(tieuBanId);
  };

  return {
    isAdmin: false,
    isTruongHoiDong,
    currentLecturerId: gvId,
    myCouncilEntries,
    myRoleKeys,
    roleBadges: roleBadges.length > 0 ? roleBadges : ["Ngoài hội đồng"],
    visibleTieuBanIds,
    canViewAllSubcommittees: isTruongHoiDong,
    canManageBatch,
    canLockBatch,
    canUnlockBatch: false,
    canExportBatchScores,
    canExportDecisions,
    canExportSubcommitteeScores,
    canGradeMemberId,
    canEditSubcommitteeNotes,
    hasAnyBatchAccess,
  };
}

export function getLecturerBatchSummary(
  gvId: string,
  dots: DotBaoCao[],
  tieuBans: TieuBan[],
  thanhVienHDs: ThanhVienHoiDong[]
): string {
  const parts: string[] = [];
  for (const d of dots) {
    const isChair = d.truong_hoi_dong_id === gvId;
    const tbIds = new Set(tieuBans.filter((t) => t.dot_id === d.id).map((t) => t.id));
    const seats = thanhVienHDs.filter((m) => tbIds.has(m.tieu_ban_id) && m.giang_vien_id === gvId);
    if (!isChair && seats.length === 0) continue;
    const roles: string[] = [];
    if (isChair) roles.push("Trưởng HĐ");
    for (const s of seats) {
      const tb = tieuBans.find((t) => t.id === s.tieu_ban_id);
      const shortRole =
        s.vai_tro === "truong_tieu_ban"
          ? "Trưởng TB"
          : s.vai_tro === "thu_ky"
          ? "Thư ký"
          : "TV";
      roles.push(`${shortRole} ${tb?.ten_tieu_ban.replace("Tiểu ban ", "TB") || ""}`);
    }
    parts.push(`${d.hoc_phan}: ${roles.join(" + ")}`);
  }
  return parts.length > 0 ? parts.join(" | ") : "GVHD / Ngoài HĐ";
}
