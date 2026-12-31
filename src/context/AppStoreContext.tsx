"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  AuthUser,
  CaiDat,
  CurrentUser,
  DotBaoCao,
  GiangVien,
  HocPhan,
  LuotBaoCao,
  NhomDeTai,
  NhomDocTruocTV,
  SinhVien,
  ThanhVienHoiDong,
  TieuBan,
  TrangThaiDuThi,
  UserAccountSummary,
  VaiTroHD,
  formatGVName,
} from "@/types";
import { initialSeedState } from "@/lib/seedData";
import { ParsedImportRow } from "@/lib/excelIO";
import {
  DEFAULT_PERMISSION_MATRIX,
  normalizePermissionMatrix,
  resolveBatchPermissions,
} from "@/lib/permissions";
import { ApiError, apiGet, apiPost, setCsrfToken } from "@/lib/apiClient";

export interface ToastItem {
  id: string;
  message: string;
  type: "success" | "warning" | "error" | "info";
}

export type SyncStatus = "idle" | "saving" | "synced" | "error";

interface AppStoreContextValue {
  state: AppState;
  hydrated: boolean;
  authUser: AuthUser | null;
  authLoading: boolean;
  userAccounts: UserAccountSummary[];
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  currentUser: CurrentUser;
  setCurrentUser: (user: CurrentUser) => void;
  currentUserLabel: string;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  refreshFromServer: (silent?: boolean) => Promise<void>;
  adminCreateLecturerAccount: (payload: {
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
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  adminResetPassword: (
    giangVienId: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  adminToggleUser: (
    giangVienId: string,
    isActive: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  selectedStudentMssv: string | null;
  openStudentTimeline: (mssv: string) => void;
  closeStudentTimeline: () => void;
  toasts: ToastItem[];
  pushToast: (message: string, type?: ToastItem["type"]) => void;
  dismissToast: (id: string) => void;
  // Settings & System
  updateSettings: (patch: Partial<CaiDat>) => void;
  exportBackupJson: () => void;
  importBackupJson: (jsonText: string) => { ok: boolean; message: string };
  resetDemoData: () => void;
  // Catalog
  updateLecturer: (id: string, patch: Partial<GiangVien>) => void;
  addLecturer: (gv: Omit<GiangVien, "id">) => void;
  addStudent: (sv: SinhVien) => void;
  // Batch CRUD & Lock
  createBatch: (params: {
    ten_dot: string;
    hoc_phan: HocPhan;
    loai_dot: DotBaoCao["loai_dot"];
    thang: number;
    nam: number;
    trong_so_gvhd: number;
    trong_so_hd: number;
    truong_hoi_dong_id?: string;
    link_drive_dot?: string;
    initialStudents?: string[];
  }) => DotBaoCao | null;
  updateBatch: (dotId: string, patch: Partial<DotBaoCao>, allowWhenLocked?: boolean) => boolean;
  setBatchChair: (dotId: string, giangVienId: string | undefined) => boolean;
  lockBatch: (dotId: string) => void;
  unlockBatch: (dotId: string, reason: string) => boolean;
  // Subcommittees & Council
  addTieuBan: (dotId: string, params: Omit<TieuBan, "id" | "dot_id" | "thu_tu">) => void;
  updateTieuBan: (tbId: string, patch: Partial<TieuBan>) => void;
  deleteTieuBan: (tbId: string) => void;
  addCouncilMember: (tieuBanId: string, giangVienId: string, vaiTro: VaiTroHD) => void;
  updateCouncilMemberRole: (memberId: string, vaiTro: VaiTroHD) => void;
  removeCouncilMember: (memberId: string) => void;
  applyAutoAssignLecturers: (
    dotId: string,
    proposals: Array<{ tieu_ban_id: string; members: Array<{ giang_vien_id: string; vai_tro: VaiTroHD }> }>
  ) => void;
  applyAutoAssignGroups: (
    dotId: string,
    assignments: Array<{ nhom_de_tai_id: string; tieu_ban_id: string | null }>
  ) => void;
  copyCouncilFromBatch: (targetDotId: string, sourceDotId: string) => void;
  // Nhom de tai & Drive
  createGroupWithStudents: (
    dotId: string,
    params: {
      ma_nhom: string;
      hinh_thuc: "ca_nhan" | "nhom";
      ten_de_tai: string;
      gvhd_id?: string;
      link_drive_thu_muc?: string;
      mssvs: string[];
    }
  ) => void;
  updateNhom: (nhomId: string, patch: Partial<NhomDeTai>) => void;
  deleteNhom: (nhomId: string) => void;
  moveNhomToTieuBan: (nhomId: string, tieuBanId: string | undefined) => void;
  reassignStudentNhom: (luotId: string, targetNhomId: string | "split_new") => void;
  removeLuotFromBatch: (luotId: string) => void;
  commitExcelImport: (dotId: string, rows: ParsedImportRow[]) => void;
  // Pre-defense per-member notes
  upsertPreDefenseNote: (
    nhomId: string,
    giangVienId: string,
    patch: Partial<Pick<NhomDocTruocTV, "da_doc" | "ghi_chu">>
  ) => void;
  // Luots & Scores
  addStudentsToBatch: (dotId: string, mssvs: string[]) => void;
  updateLuot: (luotId: string, patch: Partial<LuotBaoCao>) => void;
  applyScoreToWholeGroup: (nhomId: string, sourceLuotId: string) => void;
  setMemberScore: (
    luotId: string,
    thanhVienId: string,
    diem: number,
    nguon?: "thu_ky" | "qr_mobile" | "rubric_web",
    chiTietRubric?: Record<string, number>,
    nhanXet?: string
  ) => void;
  removeMemberScore: (luotId: string, thanhVienId: string) => void;
  bulkApplyExemption: (
    dotId: string,
    entries: Array<{ mssv: string; diem: number; so_qd: string; loai?: string }>
  ) => { updated: number; missing: string[] };
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

const EMPTY_STATE: AppState = {
  sinh_viens: [],
  giang_viens: [],
  don_vi_thuc_taps: [],
  rubrics: [],
  dot_bao_caos: [],
  tieu_bans: [],
  thanh_vien_hds: [],
  nhom_de_tais: [],
  luot_bao_caos: [],
  diem_thanh_vien_hds: [],
  nhom_doc_truoc_tvs: [],
  cai_dat: {
    ...initialSeedState.cai_dat,
    phan_quyen: DEFAULT_PERMISSION_MATRIX,
  },
  audit_logs: [],
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function hydrateState(parsed: Partial<AppState>): AppState {
  return {
    ...EMPTY_STATE,
    ...parsed,
    cai_dat: {
      ...EMPTY_STATE.cai_dat,
      ...(parsed.cai_dat || {}),
      phan_quyen: normalizePermissionMatrix(parsed.cai_dat?.phan_quyen || DEFAULT_PERMISSION_MATRIX),
    },
    nhom_doc_truoc_tvs: Array.isArray(parsed.nhom_doc_truoc_tvs) ? parsed.nhom_doc_truoc_tvs : [],
    audit_logs: Array.isArray(parsed.audit_logs) ? parsed.audit_logs : [],
  };
}

interface PendingDebounceEntry {
  action: string;
  baseBody: Record<string, unknown>;
  patch: Record<string, unknown>;
  timer: ReturnType<typeof setTimeout>;
}

interface BootstrapResponse {
  ok: true;
  version_seq: number;
  user: AuthUser;
  csrf_token: string;
  state: Partial<AppState>;
  user_accounts?: UserAccountSummary[];
}

interface MutationResponse {
  ok: true;
  version_seq?: number;
  state?: Partial<AppState>;
  user_accounts?: UserAccountSummary[];
  updated?: number;
  missing?: string[];
  counts?: Record<string, number>;
}

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(EMPTY_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userAccounts, setUserAccounts] = useState<UserAccountSummary[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [selectedStudentMssv, setSelectedStudentMssv] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const versionSeqRef = useRef<number>(0);
  const pendingWritesRef = useRef<number>(0);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const debouncedRef = useRef<Map<string, PendingDebounceEntry>>(new Map());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((message: string, type: ToastItem["type"] = "info") => {
    const id = makeId("toast");
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const clearPendingTimers = useCallback(() => {
    debouncedRef.current.forEach((entry) => clearTimeout(entry.timer));
    debouncedRef.current.clear();
    pendingWritesRef.current = 0;
  }, []);

  const applyBootstrapPayload = useCallback((data: BootstrapResponse) => {
    setAuthUser(data.user);
    setState(hydrateState(data.state));
    setUserAccounts(Array.isArray(data.user_accounts) ? data.user_accounts : []);
    versionSeqRef.current = typeof data.version_seq === "number" ? data.version_seq : 0;
    setSyncStatus("synced");
    setLastSyncedAt(new Date().toISOString());
    setHydrated(true);
  }, []);

  const refreshFromServer = useCallback(
    async (silent = false) => {
      try {
        const data = await apiGet<BootstrapResponse>("bootstrap");
        applyBootstrapPayload(data);
        if (!silent) pushToast("Đã đồng bộ dữ liệu mới nhất từ máy chủ.", "info");
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearPendingTimers();
          setAuthUser(null);
          setState(EMPTY_STATE);
          setUserAccounts([]);
          setSyncStatus("idle");
        } else if (!silent) {
          setSyncStatus("error");
          pushToast(
            err instanceof Error ? err.message : "Không thể đồng bộ dữ liệu từ máy chủ.",
            "error"
          );
        }
      }
    },
    [applyBootstrapPayload, clearPendingTimers, pushToast]
  );

  // Initial auth + bootstrap
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const me = await apiGet<{
          ok: true;
          authenticated: boolean;
          user: AuthUser | null;
          csrf_token: string;
        }>("auth_me");
        if (!active) return;
        if (me.csrf_token) setCsrfToken(me.csrf_token);
        if (me.authenticated && me.user) {
          const boot = await apiGet<BootstrapResponse>("bootstrap");
          if (!active) return;
          applyBootstrapPayload(boot);
        } else {
          setAuthUser(null);
          setHydrated(true);
        }
      } catch {
        if (!active) return;
        setAuthUser(null);
        setHydrated(true);
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [applyBootstrapPayload]);

  // Background lightweight version polling (10s normally, 5s on /batch/live)
  useEffect(() => {
    if (!authUser) return;
    const isLive =
      typeof window !== "undefined" && window.location.pathname.includes("/batch/live");
    const intervalMs = isLive ? 5000 : 10000;

    const timer = setInterval(async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (pendingWritesRef.current > 0) return;
      try {
        const res = await apiGet<{ ok: true; version_seq: number }>("version");
        if (
          pendingWritesRef.current === 0 &&
          typeof res.version_seq === "number" &&
          res.version_seq > versionSeqRef.current
        ) {
          await refreshFromServer(true);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearPendingTimers();
          setAuthUser(null);
          setState(EMPTY_STATE);
          setUserAccounts([]);
        }
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }, [authUser, refreshFromServer, clearPendingTimers]);

  const enqueueMutation = useCallback(
    (
      action: string,
      body: Record<string, unknown>,
      opts?: { applyServerState?: boolean; onSuccess?: (res: MutationResponse) => void }
    ) => {
      pendingWritesRef.current += 1;
      setSyncStatus("saving");
      const task = async () => {
        try {
          const res = await apiPost<MutationResponse>(action, body);
          if (typeof res.version_seq === "number" && res.version_seq >= versionSeqRef.current) {
            versionSeqRef.current = res.version_seq;
          }
          if (opts?.applyServerState !== false && res.state && pendingWritesRef.current <= 1) {
            setState(hydrateState(res.state));
          }
          if (Array.isArray(res.user_accounts)) {
            setUserAccounts(res.user_accounts);
          }
          setLastSyncedAt(new Date().toISOString());
          if (opts?.onSuccess) opts.onSuccess(res);
        } catch (err) {
          setSyncStatus("error");
          if (err instanceof ApiError && err.status === 401) {
            clearPendingTimers();
            setAuthUser(null);
            setState(EMPTY_STATE);
            setUserAccounts([]);
            pushToast("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.", "warning");
          } else {
            pushToast(
              err instanceof Error ? err.message : "Lưu dữ liệu lên máy chủ thất bại.",
              "error"
            );
            await refreshFromServer(true);
          }
        } finally {
          pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
          if (pendingWritesRef.current === 0) {
            setSyncStatus((prev) => (prev === "error" ? "error" : "synced"));
          }
        }
      };
      queueRef.current = queueRef.current.then(task, task);
    },
    [clearPendingTimers, pushToast, refreshFromServer]
  );

  const scheduleDebouncedMutation = useCallback(
    (
      key: string,
      action: string,
      baseBody: Record<string, unknown>,
      patch: Record<string, unknown>
    ) => {
      const existing = debouncedRef.current.get(key);
      if (existing) {
        clearTimeout(existing.timer);
        const mergedPatch = { ...existing.patch, ...patch };
        const timer = setTimeout(() => {
          debouncedRef.current.delete(key);
          pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
          enqueueMutation(
            existing.action,
            { ...existing.baseBody, patch: mergedPatch },
            { applyServerState: false }
          );
        }, 400);
        debouncedRef.current.set(key, {
          action,
          baseBody: { ...existing.baseBody, ...baseBody },
          patch: mergedPatch,
          timer,
        });
      } else {
        pendingWritesRef.current += 1;
        setSyncStatus("saving");
        const timer = setTimeout(() => {
          const entry = debouncedRef.current.get(key);
          debouncedRef.current.delete(key);
          pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
          if (entry) {
            enqueueMutation(
              entry.action,
              { ...entry.baseBody, patch: entry.patch },
              { applyServerState: false }
            );
          }
        }, 400);
        debouncedRef.current.set(key, { action, baseBody, patch: { ...patch }, timer });
      }
    },
    [enqueueMutation]
  );

  // Derive CurrentUser strictly from authenticated session
  const currentUser: CurrentUser = useMemo(() => {
    if (!authUser || authUser.role === "admin") return { mode: "admin" };
    return {
      mode: "lecturer",
      giang_vien_id: authUser.giang_vien_id || "",
    };
  }, [authUser]);

  const setCurrentUser = useCallback(() => {
    // No-op: persona switching is disabled in DB auth mode.
  }, []);

  const currentUserLabel = authUser?.email || "chua-dang-nhap";

  const login = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        await apiPost("auth_login", { email, password });
        const boot = await apiGet<BootstrapResponse>("bootstrap");
        applyBootstrapPayload(boot);
        pushToast(`Xin chào, ${boot.user.full_name}!`, "success");
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Không thể đăng nhập.",
        };
      }
    },
    [applyBootstrapPayload, pushToast]
  );

  const logout = useCallback(async () => {
    try {
      clearPendingTimers();
      await apiPost("auth_logout", {});
    } catch {
      // ignore logout network errors
    } finally {
      setAuthUser(null);
      setState(EMPTY_STATE);
      setUserAccounts([]);
      setSyncStatus("idle");
      setLastSyncedAt(null);
      versionSeqRef.current = 0;
      try {
        const me = await apiGet<{ ok: true; csrf_token: string }>("auth_me");
        if (me.csrf_token) setCsrfToken(me.csrf_token);
      } catch {
        // ignore
      }
      pushToast("Đã đăng xuất.", "info");
    }
  }, [clearPendingTimers, pushToast]);

  const changePassword = useCallback(
    async (
      currentPassword: string,
      newPassword: string
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        await apiPost("auth_change_password", {
          current_password: currentPassword,
          new_password: newPassword,
        });
        setAuthUser((prev) => (prev ? { ...prev, must_change_password: false } : prev));
        pushToast("Đã đổi mật khẩu thành công.", "success");
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Không thể đổi mật khẩu.",
        };
      }
    },
    [pushToast]
  );

  const adminCreateLecturerAccount: AppStoreContextValue["adminCreateLecturerAccount"] = useCallback(
    async (payload) => {
      try {
        const res = await apiPost<MutationResponse>("admin_create_lecturer_account", payload);
        if (typeof res.version_seq === "number") versionSeqRef.current = res.version_seq;
        if (res.state) setState(hydrateState(res.state));
        if (Array.isArray(res.user_accounts)) setUserAccounts(res.user_accounts);
        pushToast(`Đã thêm giảng viên và tạo tài khoản ${payload.email}.`, "success");
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Không thể tạo tài khoản giảng viên.",
        };
      }
    },
    [pushToast]
  );

  const adminResetPassword = useCallback(
    async (giangVienId: string, newPassword: string) => {
      try {
        const res = await apiPost<MutationResponse>("admin_reset_password", {
          giang_vien_id: giangVienId,
          new_password: newPassword,
        });
        if (typeof res.version_seq === "number") versionSeqRef.current = res.version_seq;
        if (Array.isArray(res.user_accounts)) setUserAccounts(res.user_accounts);
        pushToast("Đã đặt lại mật khẩu cho giảng viên.", "success");
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Không thể đặt lại mật khẩu.",
        };
      }
    },
    [pushToast]
  );

  const adminToggleUser = useCallback(
    async (giangVienId: string, isActive: boolean) => {
      try {
        const res = await apiPost<MutationResponse>("admin_toggle_user", {
          giang_vien_id: giangVienId,
          is_active: isActive,
        });
        if (typeof res.version_seq === "number") versionSeqRef.current = res.version_seq;
        if (Array.isArray(res.user_accounts)) setUserAccounts(res.user_accounts);
        pushToast(isActive ? "Đã mở khóa tài khoản." : "Đã khóa tài khoản đăng nhập.", "info");
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "Không thể cập nhật trạng thái tài khoản.",
        };
      }
    },
    [pushToast]
  );

  const isLocked = useCallback((dotId: string | undefined, st: AppState) => {
    if (!dotId) return false;
    const d = st.dot_bao_caos.find((x) => x.id === dotId);
    return d?.trang_thai === "da_khoa";
  }, []);

  const getPerms = useCallback(
    (dotId: string | undefined, st: AppState) => {
      const dot = st.dot_bao_caos.find((d) => d.id === dotId);
      return resolveBatchPermissions(currentUser, dot, st.tieu_bans, st.thanh_vien_hds, st.cai_dat);
    },
    [currentUser]
  );

  const appendLog = (
    st: AppState,
    hanh_dong: string,
    doi_tuong: string,
    chi_tiet: string,
    dot_id?: string,
    ly_do?: string
  ) => [
    {
      id: makeId("log"),
      thoi_gian: new Date().toISOString(),
      actor: currentUserLabel,
      hanh_dong,
      doi_tuong,
      dot_id,
      chi_tiet,
      ly_do,
    },
    ...st.audit_logs.slice(0, 199),
  ];

  const updateSettings = (patch: Partial<CaiDat>) => {
    if (currentUser.mode !== "admin") {
      pushToast("Chỉ Admin hệ thống mới được thay đổi Cài đặt & Phân quyền.", "error");
      return;
    }
    setState((prev) => ({
      ...prev,
      cai_dat: { ...prev.cai_dat, ...patch },
      audit_logs: appendLog(
        prev,
        "CAP_NHAT_CAI_DAT",
        "Cài đặt hệ thống",
        `Cập nhật cấu hình: ${Object.keys(patch).join(", ")}.`
      ),
    }));
    scheduleDebouncedMutation("settings", "update_settings", {}, patch as Record<string, unknown>);
  };

  const exportBackupJson = () => {
    if (currentUser.mode !== "admin") {
      pushToast("Chỉ Admin mới có quyền xuất Backup toàn hệ thống.", "error");
      return;
    }
    const payload = {
      schema_version: "2.0.0",
      exported_at: new Date().toISOString(),
      data: state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Backup_TT_TN_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast("Đã xuất file Backup JSON toàn bộ hệ thống.", "success");
  };

  const importBackupJson = (jsonText: string): { ok: boolean; message: string } => {
    if (currentUser.mode !== "admin") {
      return { ok: false, message: "Chỉ Admin mới có quyền khôi phục dữ liệu." };
    }
    try {
      const parsed = JSON.parse(jsonText);
      const data: Partial<AppState> = parsed.data ?? parsed;
      if (!Array.isArray(data.sinh_viens) || !Array.isArray(data.dot_bao_caos)) {
        return { ok: false, message: "Cấu trúc JSON không hợp lệ (thiếu sinh_viens / dot_bao_caos)." };
      }
      setState(hydrateState(data));
      enqueueMutation("import_backup_json", { data }, {
        applyServerState: true,
        onSuccess: () => pushToast("Đã khôi phục dữ liệu lên MySQL thành công.", "success"),
      });
      return {
        ok: true,
        message: `Đang khôi phục ${data.sinh_viens.length} SV và ${data.dot_bao_caos.length} đợt lên máy chủ...`,
      };
    } catch {
      return { ok: false, message: "Không đọc được file JSON." };
    }
  };

  const resetDemoData = () => {
    if (currentUser.mode !== "admin") {
      pushToast("Chỉ Admin mới có quyền đặt lại dữ liệu mẫu.", "error");
      return;
    }
    enqueueMutation("reset_demo_data", {}, {
      applyServerState: true,
      onSuccess: () => pushToast("Đã đặt lại toàn bộ dữ liệu mẫu trên MySQL.", "info"),
    });
  };

  const updateLecturer = (id: string, patch: Partial<GiangVien>) => {
    if (currentUser.mode !== "admin") {
      pushToast("Chỉ Admin mới có quyền chỉnh sửa danh mục giảng viên.", "error");
      return;
    }
    setState((prev) => ({
      ...prev,
      giang_viens: prev.giang_viens.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    }));
    enqueueMutation("update_lecturer", { id, patch }, { applyServerState: false });
  };

  const addLecturer = (gv: Omit<GiangVien, "id">) => {
    if (currentUser.mode !== "admin") {
      pushToast("Chỉ Admin mới có quyền thêm giảng viên.", "error");
      return;
    }
    const id = makeId("gv");
    setState((prev) => ({
      ...prev,
      giang_viens: [...prev.giang_viens, { ...gv, id }],
    }));
    enqueueMutation("add_lecturer", { gv: { ...gv, id } }, { applyServerState: true });
    pushToast(`Đã thêm giảng viên ${gv.ho_ten}.`, "success");
  };

  const addStudent = (sv: SinhVien) => {
    if (currentUser.mode !== "admin") {
      pushToast("Chỉ Admin mới có quyền thêm sinh viên.", "error");
      return;
    }
    setState((prev) => {
      if (prev.sinh_viens.some((s) => s.mssv === sv.mssv)) return prev;
      return { ...prev, sinh_viens: [...prev.sinh_viens, sv] };
    });
    enqueueMutation("add_student", { sv }, { applyServerState: true });
    pushToast(`Đã thêm sinh viên ${sv.mssv}.`, "success");
  };

  const createBatch: AppStoreContextValue["createBatch"] = (params) => {
    const isAnyChair =
      currentUser.mode === "lecturer" &&
      state.dot_bao_caos.some((d) => d.truong_hoi_dong_id === currentUser.giang_vien_id) &&
      normalizePermissionMatrix(state.cai_dat.phan_quyen).truong_hoi_dong.quan_ly_dot;
    if (currentUser.mode !== "admin" && !isAnyChair) {
      pushToast("Bạn không có quyền tạo đợt báo cáo mới.", "error");
      return null;
    }
    const id = makeId("dot");
    const newDot: DotBaoCao = {
      id,
      ten_dot: params.ten_dot,
      hoc_phan: params.hoc_phan,
      loai_dot: params.loai_dot,
      thang: params.thang,
      nam: params.nam,
      ma_mon: params.hoc_phan === "TT" ? state.cai_dat.ma_mon_tt : state.cai_dat.ma_mon_tn,
      trong_so_gvhd: params.trong_so_gvhd,
      trong_so_hd: params.trong_so_hd,
      truong_hoi_dong_id:
        params.truong_hoi_dong_id ||
        (currentUser.mode === "lecturer" ? currentUser.giang_vien_id : undefined),
      link_drive_dot: params.link_drive_dot || "",
      cau_hinh_phan_tu_dong: {
        so_thanh_vien_moi_tb: 3,
        giu_gv_da_gan: true,
        tranh_gvhd_cham_nhom_minh: true,
        gom_theo_tu_khoa: false,
      },
      snapshot_cai_dat: {
        diem_dat: state.cai_dat.diem_dat,
        bat_diem_liet_thanh_phan: state.cai_dat.bat_diem_liet_thanh_phan,
        nguong_diem_liet_gvhd: state.cai_dat.nguong_diem_liet_gvhd,
        nguong_diem_liet_hd: state.cai_dat.nguong_diem_liet_hd,
        nguong_canh_bao_lech_hd: state.cai_dat.nguong_canh_bao_lech_hd,
        dac_cach_hien_trong_qd_hd: state.cai_dat.dac_cach_hien_trong_qd_hd,
        kiem_tra_tien_quyet_tt_truoc_tn: state.cai_dat.kiem_tra_tien_quyet_tt_truoc_tn,
        the_thuc_qd: { ...state.cai_dat.the_thuc_qd },
      },
      trang_thai: params.initialStudents?.length ? "dang_thuc_hien" : "nhap",
    };

    const newNhoms: NhomDeTai[] = [];
    const newLuots: LuotBaoCao[] = [];
    for (const mssv of params.initialStudents || []) {
      const prevCount = state.luot_bao_caos.filter((l) => {
        const d = state.dot_bao_caos.find((x) => x.id === l.dot_id);
        return (
          l.sinh_vien_mssv === mssv &&
          d?.hoc_phan === params.hoc_phan &&
          l.trang_thai_du_thi !== "hoan_rut"
        );
      }).length;
      const nhomId = makeId("nh");
      newNhoms.push({
        id: nhomId,
        dot_id: id,
        ma_nhom: `CN-${mssv}`,
        hinh_thuc: "ca_nhan",
        ten_de_tai: "(Chưa cập nhật đề tài)",
        tu_khoa: [],
      });
      newLuots.push({
        id: makeId("lr"),
        dot_id: id,
        sinh_vien_mssv: mssv,
        nhom_de_tai_id: nhomId,
        lan_thu: prevCount + 1,
        ten_de_tai: "(Chưa cập nhật đề tài)",
        trang_thai_du_thi: "binh_thuong",
        diem_gvhd: null,
        diem_hd_nhap_tay: null,
        dac_cach_diem_quy_doi: null,
      });
    }

    setState((prev) => ({
      ...prev,
      dot_bao_caos: [newDot, ...prev.dot_bao_caos],
      nhom_de_tais: [...prev.nhom_de_tais, ...newNhoms],
      luot_bao_caos: [...prev.luot_bao_caos, ...newLuots],
    }));

    enqueueMutation(
      "create_batch",
      { id, ...params },
      { applyServerState: true }
    );
    pushToast(`Đã tạo đợt "${newDot.ten_dot}".`, "success");
    return newDot;
  };

  const updateBatch = (dotId: string, patch: Partial<DotBaoCao>, allowWhenLocked = false) => {
    if (!getPerms(dotId, state).canManageBatch) {
      pushToast("Bạn không có quyền chỉnh sửa đợt báo cáo này.", "error");
      return false;
    }
    if (!allowWhenLocked && isLocked(dotId, state)) {
      pushToast("Đợt đã khóa — không thể chỉnh sửa.", "error");
      return false;
    }
    setState((prev) => ({
      ...prev,
      dot_bao_caos: prev.dot_bao_caos.map((x) => (x.id === dotId ? { ...x, ...patch } : x)),
    }));
    scheduleDebouncedMutation(
      `batch:${dotId}`,
      "update_batch",
      { dot_id: dotId, allow_when_locked: allowWhenLocked },
      patch as Record<string, unknown>
    );
    return true;
  };

  const setBatchChair = (dotId: string, giangVienId: string | undefined) => {
    if (currentUser.mode !== "admin") {
      pushToast("Chỉ Admin hệ thống mới được chỉ định Trưởng Hội đồng.", "error");
      return false;
    }
    if (isLocked(dotId, state)) {
      pushToast("Đợt đã khóa — không thể đổi Trưởng Hội đồng.", "error");
      return false;
    }
    setState((prev) => ({
      ...prev,
      dot_bao_caos: prev.dot_bao_caos.map((x) =>
        x.id === dotId ? { ...x, truong_hoi_dong_id: giangVienId } : x
      ),
    }));
    enqueueMutation(
      "set_batch_chair",
      { dot_id: dotId, giang_vien_id: giangVienId || null },
      { applyServerState: true }
    );
    pushToast("Đã cập nhật Trưởng Hội đồng cho đợt.", "success");
    return true;
  };

  const lockBatch = (dotId: string) => {
    if (!getPerms(dotId, state).canLockBatch) {
      pushToast("Bạn không có quyền khóa đợt báo cáo.", "error");
      return;
    }
    setState((prev) => ({
      ...prev,
      dot_bao_caos: prev.dot_bao_caos.map((x) =>
        x.id === dotId
          ? {
              ...x,
              trang_thai: "da_khoa",
              locked_at: new Date().toISOString(),
              locked_by: currentUserLabel,
            }
          : x
      ),
    }));
    enqueueMutation("lock_batch", { dot_id: dotId }, { applyServerState: true });
    pushToast("Đã khóa đợt báo cáo. Mọi chỉnh sửa đã bị chặn.", "success");
  };

  const unlockBatch = (dotId: string, reason: string) => {
    if (currentUser.mode !== "admin") {
      pushToast("Chỉ Admin hệ thống mới có quyền mở khóa đợt.", "error");
      return false;
    }
    if (!reason.trim()) {
      pushToast("Vui lòng nhập lý do mở khóa đợt.", "warning");
      return false;
    }
    setState((prev) => ({
      ...prev,
      dot_bao_caos: prev.dot_bao_caos.map((x) =>
        x.id === dotId
          ? {
              ...x,
              trang_thai: "hoan_tat",
              locked_at: undefined,
              locked_by: undefined,
              ly_do_mo_khoa: reason.trim(),
            }
          : x
      ),
    }));
    enqueueMutation("unlock_batch", { dot_id: dotId, reason: reason.trim() }, { applyServerState: true });
    pushToast("Đã mở khóa đợt báo cáo.", "warning");
    return true;
  };

  const addTieuBan = (dotId: string, params: Omit<TieuBan, "id" | "dot_id" | "thu_tu">) => {
    if (!getPerms(dotId, state).canManageBatch) {
      pushToast("Bạn không có quyền thêm tiểu ban.", "error");
      return;
    }
    if (isLocked(dotId, state)) {
      pushToast("Đợt đã khóa.", "error");
      return;
    }
    const id = makeId("tb");
    setState((prev) => {
      const existing = prev.tieu_bans.filter((t) => t.dot_id === dotId);
      const newTB: TieuBan = { ...params, id, dot_id: dotId, thu_tu: existing.length + 1 };
      return { ...prev, tieu_bans: [...prev.tieu_bans, newTB] };
    });
    enqueueMutation("add_tieu_ban", { id, dot_id: dotId, params }, { applyServerState: true });
    pushToast(`Đã thêm ${params.ten_tieu_ban}.`, "success");
  };

  const updateTieuBan = (tbId: string, patch: Partial<TieuBan>) => {
    const tb = state.tieu_bans.find((t) => t.id === tbId);
    if (!tb || !getPerms(tb.dot_id, state).canManageBatch || isLocked(tb.dot_id, state)) return;
    setState((prev) => ({
      ...prev,
      tieu_bans: prev.tieu_bans.map((t) => (t.id === tbId ? { ...t, ...patch } : t)),
    }));
    scheduleDebouncedMutation(
      `tb:${tbId}`,
      "update_tieu_ban",
      { tb_id: tbId },
      patch as Record<string, unknown>
    );
  };

  const deleteTieuBan = (tbId: string) => {
    const tb = state.tieu_bans.find((t) => t.id === tbId);
    if (!tb) return;
    if (!getPerms(tb.dot_id, state).canManageBatch) {
      pushToast("Bạn không có quyền xóa tiểu ban.", "error");
      return;
    }
    if (isLocked(tb.dot_id, state)) {
      pushToast("Đợt đã khóa.", "error");
      return;
    }
    setState((prev) => ({
      ...prev,
      tieu_bans: prev.tieu_bans.filter((t) => t.id !== tbId),
      thanh_vien_hds: prev.thanh_vien_hds.filter((m) => m.tieu_ban_id !== tbId),
      nhom_de_tais: prev.nhom_de_tais.map((n) =>
        n.tieu_ban_id === tbId ? { ...n, tieu_ban_id: undefined } : n
      ),
      luot_bao_caos: prev.luot_bao_caos.map((l) =>
        l.tieu_ban_id === tbId ? { ...l, tieu_ban_id: undefined } : l
      ),
    }));
    enqueueMutation("delete_tieu_ban", { tb_id: tbId }, { applyServerState: true });
    pushToast("Đã xóa tiểu ban và trả các nhóm về kho chưa gán.", "info");
  };

  const addCouncilMember = (tieuBanId: string, giangVienId: string, vaiTro: VaiTroHD) => {
    const tb = state.tieu_bans.find((t) => t.id === tieuBanId);
    const gv = state.giang_viens.find((g) => g.id === giangVienId);
    if (!tb || !gv) return;
    if (!getPerms(tb.dot_id, state).canManageBatch) {
      pushToast("Bạn không có quyền thay đổi thành viên hội đồng.", "error");
      return;
    }
    if (isLocked(tb.dot_id, state)) {
      pushToast("Đợt đã khóa.", "error");
      return;
    }
    if (
      state.thanh_vien_hds.some(
        (m) => m.tieu_ban_id === tieuBanId && m.giang_vien_id === giangVienId
      )
    ) {
      pushToast("Giảng viên này đã có trong tiểu ban.", "error");
      return;
    }
    setState((prev) => {
      const order = prev.thanh_vien_hds.filter((m) => m.tieu_ban_id === tieuBanId).length + 1;
      const newMem: ThanhVienHoiDong = {
        id: makeId("tv"),
        tieu_ban_id: tieuBanId,
        giang_vien_id: gv.id,
        vai_tro: vaiTro,
        snapshot_hoc_vi: gv.hoc_vi,
        snapshot_ho_ten: gv.ho_ten,
        snapshot_chuc_vu: gv.chuc_vu,
        thu_tu: order,
      };
      return { ...prev, thanh_vien_hds: [...prev.thanh_vien_hds, newMem] };
    });
    enqueueMutation(
      "add_council_member",
      { tieu_ban_id: tieuBanId, giang_vien_id: giangVienId, vai_tro: vaiTro },
      { applyServerState: true }
    );
  };

  const updateCouncilMemberRole = (memberId: string, vaiTro: VaiTroHD) => {
    const mem = state.thanh_vien_hds.find((m) => m.id === memberId);
    const tb = mem ? state.tieu_bans.find((t) => t.id === mem.tieu_ban_id) : undefined;
    if (!mem || !tb) return;
    if (!getPerms(tb.dot_id, state).canManageBatch) {
      pushToast("Bạn không có quyền đổi vai trò hội đồng.", "error");
      return;
    }
    if (isLocked(tb.dot_id, state)) {
      pushToast("Đợt đã khóa — không thể đổi vai trò hội đồng.", "error");
      return;
    }
    setState((prev) => ({
      ...prev,
      thanh_vien_hds: prev.thanh_vien_hds.map((m) =>
        m.id === memberId ? { ...m, vai_tro: vaiTro } : m
      ),
    }));
    enqueueMutation(
      "update_council_member_role",
      { member_id: memberId, vai_tro: vaiTro },
      { applyServerState: true }
    );
  };

  const removeCouncilMember = (memberId: string) => {
    const mem = state.thanh_vien_hds.find((m) => m.id === memberId);
    const tb = mem ? state.tieu_bans.find((t) => t.id === mem.tieu_ban_id) : undefined;
    if (!mem || !tb) return;
    if (!getPerms(tb.dot_id, state).canManageBatch) {
      pushToast("Bạn không có quyền gỡ thành viên hội đồng.", "error");
      return;
    }
    if (isLocked(tb.dot_id, state)) {
      pushToast("Đợt đã khóa.", "error");
      return;
    }
    setState((prev) => ({
      ...prev,
      thanh_vien_hds: prev.thanh_vien_hds.filter((m) => m.id !== memberId),
      diem_thanh_vien_hds: prev.diem_thanh_vien_hds.filter((d) => d.thanh_vien_id !== memberId),
    }));
    enqueueMutation("remove_council_member", { member_id: memberId }, { applyServerState: true });
  };

  const applyAutoAssignLecturers: AppStoreContextValue["applyAutoAssignLecturers"] = (
    dotId,
    proposals
  ) => {
    if (!getPerms(dotId, state).canManageBatch || isLocked(dotId, state)) {
      pushToast("Không có quyền hoặc đợt đã khóa.", "error");
      return;
    }
    enqueueMutation("apply_auto_assign_lecturers", { dot_id: dotId, proposals }, { applyServerState: true });
    pushToast("Đã áp dụng phân tự động giảng viên vào các tiểu ban.", "success");
  };

  const applyAutoAssignGroups: AppStoreContextValue["applyAutoAssignGroups"] = (
    dotId,
    assignments
  ) => {
    if (!getPerms(dotId, state).canManageBatch || isLocked(dotId, state)) {
      pushToast("Không có quyền hoặc đợt đã khóa.", "error");
      return;
    }
    setState((prev) => {
      const map = new Map(assignments.map((a) => [a.nhom_de_tai_id, a.tieu_ban_id ?? undefined]));
      return {
        ...prev,
        nhom_de_tais: prev.nhom_de_tais.map((n) =>
          map.has(n.id) ? { ...n, tieu_ban_id: map.get(n.id) } : n
        ),
        luot_bao_caos: prev.luot_bao_caos.map((l) =>
          l.nhom_de_tai_id && map.has(l.nhom_de_tai_id)
            ? { ...l, tieu_ban_id: map.get(l.nhom_de_tai_id) }
            : l
        ),
      };
    });
    enqueueMutation("apply_auto_assign_groups", { dot_id: dotId, assignments }, { applyServerState: true });
    pushToast("Đã phân tự động nhóm/SV vào tiểu ban (không tách rời SV cùng nhóm).", "success");
  };

  const copyCouncilFromBatch = (targetDotId: string, sourceDotId: string) => {
    if (!getPerms(targetDotId, state).canManageBatch || isLocked(targetDotId, state)) {
      pushToast("Không có quyền hoặc đợt đã khóa.", "error");
      return;
    }
    enqueueMutation(
      "copy_council_from_batch",
      { target_dot_id: targetDotId, source_dot_id: sourceDotId },
      { applyServerState: true }
    );
    pushToast("Đã sao chép tiểu ban và thành viên từ đợt cũ.", "success");
  };

  const createGroupWithStudents: AppStoreContextValue["createGroupWithStudents"] = (
    dotId,
    params
  ) => {
    if (!getPerms(dotId, state).canManageBatch || isLocked(dotId, state)) {
      pushToast("Không có quyền hoặc đợt đã khóa.", "error");
      return;
    }
    enqueueMutation(
      "create_group_with_students",
      { dot_id: dotId, params },
      { applyServerState: true }
    );
    pushToast(`Đã thêm nhóm/đề tài ${params.ma_nhom}.`, "success");
  };

  const updateNhom = (nhomId: string, patch: Partial<NhomDeTai>) => {
    const nhom = state.nhom_de_tais.find((n) => n.id === nhomId);
    if (!nhom) return;
    if (!getPerms(nhom.dot_id, state).canManageBatch) {
      pushToast("Bạn không có quyền chỉnh sửa thông tin nhóm đề tài.", "error");
      return;
    }
    if (isLocked(nhom.dot_id, state)) {
      pushToast("Đợt đã khóa — không thể chỉnh sửa.", "error");
      return;
    }
    const shouldSync =
      patch.tieu_ban_id !== undefined ||
      patch.gvhd_id !== undefined ||
      patch.ten_de_tai !== undefined;
    setState((prev) => ({
      ...prev,
      nhom_de_tais: prev.nhom_de_tais.map((n) => (n.id === nhomId ? { ...n, ...patch } : n)),
      luot_bao_caos: shouldSync
        ? prev.luot_bao_caos.map((l) =>
            l.nhom_de_tai_id === nhomId
              ? {
                  ...l,
                  tieu_ban_id: patch.tieu_ban_id !== undefined ? patch.tieu_ban_id : l.tieu_ban_id,
                  gvhd_id: patch.gvhd_id !== undefined ? patch.gvhd_id : l.gvhd_id,
                  ten_de_tai: patch.ten_de_tai !== undefined ? patch.ten_de_tai : l.ten_de_tai,
                }
              : l
          )
        : prev.luot_bao_caos,
    }));
    // Normalize undefined explicit keys to null so PHP clears FK fields cleanly
    const wirePatch: Record<string, unknown> = { ...patch };
    if ("tieu_ban_id" in patch && patch.tieu_ban_id === undefined) wirePatch.tieu_ban_id = null;
    if ("gvhd_id" in patch && patch.gvhd_id === undefined) wirePatch.gvhd_id = null;
    enqueueMutation("update_nhom", { nhom_id: nhomId, patch: wirePatch }, { applyServerState: true });
  };

  const deleteNhom = (nhomId: string) => {
    const nhom = state.nhom_de_tais.find((n) => n.id === nhomId);
    if (!nhom) return;
    if (!getPerms(nhom.dot_id, state).canManageBatch || isLocked(nhom.dot_id, state)) {
      pushToast("Không có quyền xóa nhóm hoặc đợt đã khóa.", "error");
      return;
    }
    setState((prev) => {
      const deletedLuotIds = new Set(
        prev.luot_bao_caos.filter((l) => l.nhom_de_tai_id === nhomId).map((l) => l.id)
      );
      return {
        ...prev,
        nhom_de_tais: prev.nhom_de_tais.filter((n) => n.id !== nhomId),
        luot_bao_caos: prev.luot_bao_caos.filter((l) => l.nhom_de_tai_id !== nhomId),
        diem_thanh_vien_hds: prev.diem_thanh_vien_hds.filter((d) => !deletedLuotIds.has(d.luot_id)),
        nhom_doc_truoc_tvs: prev.nhom_doc_truoc_tvs.filter((x) => x.nhom_de_tai_id !== nhomId),
      };
    });
    enqueueMutation("delete_nhom", { nhom_id: nhomId }, { applyServerState: true });
    pushToast("Đã xóa nhóm khỏi đợt.", "info");
  };

  const moveNhomToTieuBan = (nhomId: string, tieuBanId: string | undefined) => {
    updateNhom(nhomId, { tieu_ban_id: tieuBanId });
  };

  const reassignStudentNhom = (luotId: string, targetNhomId: string | "split_new") => {
    const luot = state.luot_bao_caos.find((l) => l.id === luotId);
    if (!luot) return;
    if (!getPerms(luot.dot_id, state).canManageBatch || isLocked(luot.dot_id, state)) {
      pushToast("Không có quyền hoặc đợt đã khóa.", "error");
      return;
    }
    enqueueMutation(
      "reassign_student_nhom",
      { luot_id: luotId, target_nhom_id: targetNhomId },
      { applyServerState: true }
    );
    pushToast("Đã chuyển nhóm / tách sinh viên.", "success");
  };

  const removeLuotFromBatch = (luotId: string) => {
    const luot = state.luot_bao_caos.find((l) => l.id === luotId);
    if (!luot) return;
    if (!getPerms(luot.dot_id, state).canManageBatch || isLocked(luot.dot_id, state)) {
      pushToast("Không có quyền xóa sinh viên hoặc đợt đã khóa.", "error");
      return;
    }
    enqueueMutation("remove_luot_from_batch", { luot_id: luotId }, { applyServerState: true });
    pushToast("Đã gỡ sinh viên khỏi đợt.", "info");
  };

  const upsertPreDefenseNote: AppStoreContextValue["upsertPreDefenseNote"] = (
    nhomId,
    giangVienId,
    patch
  ) => {
    const nhom = state.nhom_de_tais.find((n) => n.id === nhomId);
    if (!nhom) return;
    if (currentUser.mode === "lecturer" && currentUser.giang_vien_id !== giangVienId) {
      pushToast("Bạn chỉ được sửa ghi chú đọc trước của chính mình.", "error");
      return;
    }
    const perms = getPerms(nhom.dot_id, state);
    if (!perms.isAdmin && nhom.tieu_ban_id && !perms.canEditSubcommitteeNotes(nhom.tieu_ban_id)) {
      pushToast("Bạn không thuộc tiểu ban của nhóm này.", "error");
      return;
    }
    setState((prev) => {
      const idx = prev.nhom_doc_truoc_tvs.findIndex(
        (x) => x.nhom_de_tai_id === nhomId && x.giang_vien_id === giangVienId
      );
      const next = [...prev.nhom_doc_truoc_tvs];
      if (idx >= 0) {
        next[idx] = { ...next[idx], ...patch, updated_at: new Date().toISOString() };
      } else {
        next.push({
          id: makeId("ndt"),
          nhom_de_tai_id: nhomId,
          giang_vien_id: giangVienId,
          da_doc: patch.da_doc ?? false,
          ghi_chu: patch.ghi_chu ?? "",
          updated_at: new Date().toISOString(),
        });
      }
      return { ...prev, nhom_doc_truoc_tvs: next };
    });
    scheduleDebouncedMutation(
      `ndt:${nhomId}:${giangVienId}`,
      "upsert_pre_defense_note",
      { nhom_de_tai_id: nhomId, giang_vien_id: giangVienId },
      patch as Record<string, unknown>
    );
  };

  const commitExcelImport = (dotId: string, rows: ParsedImportRow[]) => {
    const validRows = rows.filter((r) => r.errors.length === 0);
    if (validRows.length === 0) {
      pushToast("Không có dòng hợp lệ để import.", "error");
      return;
    }
    if (!getPerms(dotId, state).canManageBatch || isLocked(dotId, state)) {
      pushToast("Bạn không có quyền import hoặc đợt đã khóa.", "error");
      return;
    }
    enqueueMutation(
      "commit_excel_import",
      { dot_id: dotId, rows: validRows },
      { applyServerState: true }
    );
    pushToast(`Đang import tự gán ${validRows.length} dòng vào cơ sở dữ liệu...`, "success");
  };

  const addStudentsToBatch = (dotId: string, mssvs: string[]) => {
    if (!getPerms(dotId, state).canManageBatch || isLocked(dotId, state)) {
      pushToast("Không có quyền hoặc đợt đã khóa.", "error");
      return;
    }
    enqueueMutation("add_students_to_batch", { dot_id: dotId, mssvs }, { applyServerState: true });
    pushToast(`Đã thêm ${mssvs.length} sinh viên vào đợt.`, "success");
  };

  const updateLuot = (luotId: string, patch: Partial<LuotBaoCao>) => {
    const l = state.luot_bao_caos.find((x) => x.id === luotId);
    if (!l) return;
    if (isLocked(l.dot_id, state)) {
      pushToast("Đợt đã khóa — không thể chỉnh sửa.", "error");
      return;
    }
    const perms = getPerms(l.dot_id, state);
    const onlyQA = Object.keys(patch).every((k) => k === "noi_dung_hoi_dap");
    if (onlyQA) {
      if (!perms.isAdmin && (!l.tieu_ban_id || !perms.canEditSubcommitteeNotes(l.tieu_ban_id))) {
        pushToast("Bạn không có quyền ghi biên bản tiểu ban này.", "error");
        return;
      }
    } else if (!perms.canManageBatch) {
      pushToast("Chỉ Admin hoặc Trưởng Hội đồng mới được sửa trực tiếp trường này.", "error");
      return;
    }
    setState((prev) => ({
      ...prev,
      luot_bao_caos: prev.luot_bao_caos.map((x) => (x.id === luotId ? { ...x, ...patch } : x)),
    }));
    scheduleDebouncedMutation(
      `luot:${luotId}`,
      "update_luot",
      { luot_id: luotId },
      patch as Record<string, unknown>
    );
  };

  const applyScoreToWholeGroup = (nhomId: string, sourceLuotId: string) => {
    const nhom = state.nhom_de_tais.find((n) => n.id === nhomId);
    const src = state.luot_bao_caos.find((l) => l.id === sourceLuotId);
    if (!nhom || !src) return;
    if (isLocked(nhom.dot_id, state)) {
      pushToast("Đợt đã khóa.", "error");
      return;
    }
    enqueueMutation(
      "apply_score_to_whole_group",
      { nhom_id: nhomId, source_luot_id: sourceLuotId },
      { applyServerState: true }
    );
    pushToast("Đã sao chép điểm (gồm cả điểm thành viên/Rubric được phép) cho cả nhóm.", "success");
  };

  const setMemberScore: AppStoreContextValue["setMemberScore"] = (
    luotId,
    thanhVienId,
    diem,
    nguon = "thu_ky",
    chiTietRubric,
    nhanXet
  ) => {
    const l = state.luot_bao_caos.find((x) => x.id === luotId);
    if (!l) return;
    if (isLocked(l.dot_id, state)) {
      pushToast("Đợt đã khóa — không thể chấm điểm.", "error");
      return;
    }
    if (!getPerms(l.dot_id, state).canGradeMemberId(thanhVienId)) {
      pushToast("Bạn không có quyền chấm hoặc sửa điểm của thành viên hội đồng khác.", "error");
      return;
    }
    setState((prev) => {
      const idx = prev.diem_thanh_vien_hds.findIndex(
        (d) => d.luot_id === luotId && d.thanh_vien_id === thanhVienId
      );
      const next = [...prev.diem_thanh_vien_hds];
      if (idx >= 0) {
        next[idx] = {
          ...next[idx],
          diem,
          nguon_nhap: nguon,
          chi_tiet_rubric: chiTietRubric ?? next[idx].chi_tiet_rubric,
          nhan_xet: nhanXet ?? next[idx].nhan_xet,
          updated_at: new Date().toISOString(),
        };
      } else {
        next.push({
          id: makeId("dtv"),
          luot_id: luotId,
          thanh_vien_id: thanhVienId,
          diem,
          nguon_nhap: nguon,
          chi_tiet_rubric: chiTietRubric,
          nhan_xet: nhanXet,
          updated_at: new Date().toISOString(),
        });
      }
      return { ...prev, diem_thanh_vien_hds: next };
    });
    enqueueMutation(
      "set_member_score",
      {
        luot_id: luotId,
        thanh_vien_id: thanhVienId,
        diem,
        nguon,
        chi_tiet_rubric: chiTietRubric ?? null,
        nhan_xet: nhanXet ?? null,
      },
      { applyServerState: false }
    );
  };

  const removeMemberScore = (luotId: string, thanhVienId: string) => {
    const l = state.luot_bao_caos.find((x) => x.id === luotId);
    if (!l) return;
    if (isLocked(l.dot_id, state)) {
      pushToast("Đợt đã khóa — không thể xóa điểm.", "error");
      return;
    }
    if (!getPerms(l.dot_id, state).canGradeMemberId(thanhVienId)) {
      pushToast("Bạn không có quyền xóa điểm của thành viên hội đồng khác.", "error");
      return;
    }
    setState((prev) => ({
      ...prev,
      diem_thanh_vien_hds: prev.diem_thanh_vien_hds.filter(
        (d) => !(d.luot_id === luotId && d.thanh_vien_id === thanhVienId)
      ),
    }));
    enqueueMutation(
      "remove_member_score",
      { luot_id: luotId, thanh_vien_id: thanhVienId },
      { applyServerState: false }
    );
  };

  const bulkApplyExemption: AppStoreContextValue["bulkApplyExemption"] = (dotId, entries) => {
    if (!getPerms(dotId, state).canManageBatch || isLocked(dotId, state)) {
      pushToast("Bạn không có quyền cập nhật đặc cách hoặc đợt đã khóa.", "error");
      return { updated: 0, missing: entries.map((e) => e.mssv) };
    }
    let updated = 0;
    const missing: string[] = [];
    for (const e of entries) {
      if (state.luot_bao_caos.some((l) => l.dot_id === dotId && l.sinh_vien_mssv === e.mssv)) {
        updated++;
      } else {
        missing.push(e.mssv);
      }
    }
    setState((prev) => ({
      ...prev,
      luot_bao_caos: prev.luot_bao_caos.map((l) => {
        if (l.dot_id !== dotId) return l;
        const match = entries.find((e) => e.mssv === l.sinh_vien_mssv);
        if (!match) return l;
        return {
          ...l,
          trang_thai_du_thi: "dac_cach" as TrangThaiDuThi,
          dac_cach_diem_quy_doi: match.diem,
          dac_cach_so_qd: match.so_qd,
          dac_cach_loai: match.loai || l.dac_cach_loai || "Đặc cách thành tích",
        };
      }),
    }));
    enqueueMutation(
      "bulk_apply_exemption",
      { dot_id: dotId, entries },
      { applyServerState: true }
    );
    if (updated > 0) pushToast(`Đã cập nhật đặc cách cho ${updated} sinh viên.`, "success");
    return { updated, missing };
  };

  return (
    <AppStoreContext.Provider
      value={{
        state,
        hydrated,
        authUser,
        authLoading,
        userAccounts,
        syncStatus,
        lastSyncedAt,
        currentUser,
        setCurrentUser,
        currentUserLabel,
        login,
        logout,
        changePassword,
        refreshFromServer,
        adminCreateLecturerAccount,
        adminResetPassword,
        adminToggleUser,
        selectedStudentMssv,
        openStudentTimeline: (mssv) => setSelectedStudentMssv(mssv),
        closeStudentTimeline: () => setSelectedStudentMssv(null),
        toasts,
        pushToast,
        dismissToast,
        updateSettings,
        exportBackupJson,
        importBackupJson,
        resetDemoData,
        updateLecturer,
        addLecturer,
        addStudent,
        createBatch,
        updateBatch,
        setBatchChair,
        lockBatch,
        unlockBatch,
        addTieuBan,
        updateTieuBan,
        deleteTieuBan,
        addCouncilMember,
        updateCouncilMemberRole,
        removeCouncilMember,
        applyAutoAssignLecturers,
        applyAutoAssignGroups,
        copyCouncilFromBatch,
        createGroupWithStudents,
        updateNhom,
        deleteNhom,
        moveNhomToTieuBan,
        reassignStudentNhom,
        removeLuotFromBatch,
        commitExcelImport,
        upsertPreDefenseNote,
        addStudentsToBatch,
        updateLuot,
        applyScoreToWholeGroup,
        setMemberScore,
        removeMemberScore,
        bulkApplyExemption,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error("useAppStore must be used inside AppStoreProvider");
  return ctx;
}
