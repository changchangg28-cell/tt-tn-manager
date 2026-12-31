"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  Database,
  FolderKanban,
  GraduationCap,
  Info,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { StudentTimelineModal } from "./StudentTimelineModal";
import { LoginScreen } from "./LoginScreen";
import { ChangePasswordModal } from "./ChangePasswordModal";
import { normalizeVietnamese } from "@/types";
import { resolveBatchPermissions, resolveSystemPermissions } from "@/lib/permissions";

const ALL_NAV_ITEMS = [
  { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard, adminOnly: false },
  { href: "/batches", label: "Đợt báo cáo", icon: FolderKanban, adminOnly: false },
  { href: "/students", label: "Sinh viên", icon: GraduationCap, adminOnly: false },
  { href: "/lecturers", label: "Giảng viên & Thù lao", icon: Users, adminOnly: false },
  { href: "/analytics", label: "Kiểm định & Phổ điểm", icon: BarChart3, adminOnly: false },
  { href: "/settings", label: "Cài đặt & Phân quyền", icon: Settings, adminOnly: true },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    state,
    authUser,
    authLoading,
    syncStatus,
    currentUser,
    login,
    logout,
    changePassword,
    refreshFromServer,
    openStudentTimeline,
    toasts,
    dismissToast,
  } = useAppStore();

  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [pwBannerDismissed, setPwBannerDismissed] = useState(false);

  const sysPerms = useMemo(
    () => resolveSystemPermissions(currentUser, state.dot_bao_caos, state.cai_dat),
    [currentUser, state.dot_bao_caos, state.cai_dat]
  );

  const isManager = sysPerms.isAdmin || sysPerms.isAnyTruongHD;

  const navItems = useMemo(() => {
    if (!isManager) {
      return [{ href: "/batches", label: "Đợt chấm của tôi", icon: FolderKanban, adminOnly: false }];
    }
    return ALL_NAV_ITEMS.filter((item) => !item.adminOnly || sysPerms.canAccessSettings);
  }, [isManager, sysPerms.canAccessSettings]);

  const sidebarBatches = useMemo(() => {
    if (isManager) return state.dot_bao_caos.slice(0, 4);
    return state.dot_bao_caos.filter(
      (d) =>
        resolveBatchPermissions(
          currentUser,
          d,
          state.tieu_bans,
          state.thanh_vien_hds,
          state.cai_dat
        ).hasAnyBatchAccess
    );
  }, [isManager, currentUser, state.dot_bao_caos, state.tieu_bans, state.thanh_vien_hds, state.cai_dat]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const searchResults = useMemo(() => {
    const q = normalizeVietnamese(cmdQuery);
    const students = state.sinh_viens
      .filter(
        (s) =>
          !q ||
          s.mssv.includes(q) ||
          normalizeVietnamese(`${s.ho_dem} ${s.ten}`).includes(q) ||
          normalizeVietnamese(s.lop).includes(q)
      )
      .slice(0, 6);
    const batches = state.dot_bao_caos
      .filter((b) => !q || normalizeVietnamese(b.ten_dot).includes(q))
      .slice(0, 4);
    const groups = state.nhom_de_tais
      .filter(
        (n) =>
          q &&
          (normalizeVietnamese(n.ma_nhom).includes(q) ||
            normalizeVietnamese(n.ten_de_tai).includes(q))
      )
      .slice(0, 4);
    return { students, batches, groups };
  }, [cmdQuery, state]);

  const toastContainer = (
    <div className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-lg bg-white ${
            t.type === "success"
              ? "border-emerald-200 text-emerald-800"
              : t.type === "warning"
              ? "border-amber-200 text-amber-800"
              : t.type === "error"
              ? "border-rose-200 text-rose-800"
              : "border-slate-200 text-slate-700"
          }`}
        >
          {t.type === "success" && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />}
          {t.type === "warning" && <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />}
          {t.type === "error" && <XCircle className="h-4 w-4 shrink-0 text-rose-500" />}
          {t.type === "info" && <Info className="h-4 w-4 shrink-0 text-indigo-500" />}
          <span className="flex-1 leading-relaxed">{t.message}</span>
          <button onClick={() => dismissToast(t.id)} className="text-slate-400 hover:text-slate-600">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );

  if (authLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAFA] gap-3 text-slate-500">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        <div className="text-xs font-medium">Đang kết nối cơ sở dữ liệu...</div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <>
        <LoginScreen onLogin={login} />
        {toastContainer}
      </>
    );
  }

  const syncBadgeText =
    syncStatus === "saving"
      ? "Đang lưu DB..."
      : syncStatus === "error"
      ? "Lỗi đồng bộ DB"
      : "Đã đồng bộ DB";

  const syncBadgeColor =
    syncStatus === "saving"
      ? "text-amber-700 bg-amber-50 border-amber-200"
      : syncStatus === "error"
      ? "text-rose-700 bg-rose-50 border-rose-200"
      : "text-emerald-700 bg-emerald-50 border-emerald-200";

  const renderSidebarContent = () => (
    <>
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <BookOpenCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-slate-900">TT & TN Manager</div>
            <div className="truncate text-[11px] text-slate-500">Quản lý Thực tập & Tốt nghiệp</div>
          </div>
        </div>
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="md:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          aria-label="Đóng menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
        {navItems.map((item) => {
          const active =
            item.href === "/dashboard"
              ? pathname === "/" || pathname.startsWith("/dashboard")
              : item.href === "/batches"
              ? pathname.startsWith("/batches") || pathname.startsWith("/batch")
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? "text-indigo-600" : "text-slate-400"}`} />
              {item.label}
            </Link>
          );
        })}

        <div className="pt-4 mt-4 border-t border-slate-100">
          <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {isManager ? "Đợt gần đây" : "Các đợt của tôi"}
          </div>
          {sidebarBatches.length === 0 ? (
            <div className="px-3 py-1.5 text-xs text-slate-400">Chưa có đợt nào được phân công.</div>
          ) : (
            sidebarBatches.map((d) => (
              <Link
                key={d.id}
                href={`/batch?id=${d.id}`}
                className={`flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-xs transition-colors ${
                  pathname.startsWith("/batch") && !pathname.startsWith("/batches")
                    ? "text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span className="truncate">{d.ten_dot}</span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    d.hoc_phan === "TN"
                      ? "bg-indigo-50 text-indigo-700"
                      : "bg-sky-50 text-sky-700"
                  }`}
                >
                  {d.hoc_phan}
                </span>
              </Link>
            ))
          )}
        </div>
      </nav>

      {/* Authenticated User Card */}
      <div className="border-t border-slate-100 p-3 space-y-2.5 bg-slate-50/70">
        <div className="flex items-start gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-slate-900">{authUser.full_name}</div>
            <div className="truncate text-[10px] text-slate-500">{authUser.email}</div>
            <div className="mt-0.5 text-[10px] font-medium text-indigo-700">
              {authUser.role === "admin"
                ? "Admin hệ thống"
                : sysPerms.isAnyTruongHD
                ? "Trưởng Hội đồng"
                : "Thành viên Hội đồng"}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${syncBadgeColor}`}
          >
            <Database className="h-3 w-3 shrink-0" />
            {syncBadgeText}
          </span>
          <button
            onClick={() => refreshFromServer(false)}
            className="rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:bg-slate-50 hover:text-indigo-600"
            title="Làm mới dữ liệu từ MySQL"
            aria-label="Làm mới dữ liệu"
          >
            <RefreshCw className={`h-3 w-3 ${syncStatus === "saving" ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => setChangePwOpen(true)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            <KeyRound className="h-3 w-3" />
            Đổi MK
          </button>
          <button
            onClick={() => logout()}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
          >
            <LogOut className="h-3 w-3" />
            Đăng xuất
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-[#FAFAFA]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden md:flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile / Tablet Drawer */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex md:hidden bg-slate-900/40 backdrop-blur-[1px]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 backdrop-blur px-4 md:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              onClick={() => setCmdOpen(true)}
              className="flex w-44 sm:w-80 items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-500 hover:border-slate-300 hover:bg-white transition-colors"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate">Tìm sinh viên, đề tài...</span>
              </span>
              <kbd className="hidden sm:inline rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                ⌘K
              </kbd>
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                authUser.role === "admin"
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : sysPerms.isAnyTruongHD
                  ? "border-violet-200 bg-violet-50 text-violet-700"
                  : "border-sky-200 bg-sky-50 text-sky-700"
              }`}
            >
              {authUser.full_name}
            </span>
          </div>
        </header>

        {authUser.must_change_password && !pwBannerDismissed && (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 md:px-6 py-2 text-xs text-amber-800">
            <span>
              Bạn đang sử dụng mật khẩu mặc định hoặc vừa được đặt lại. Vui lòng đổi mật khẩu để bảo
              mật tài khoản.
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setChangePwOpen(true)}
                className="rounded-lg bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700"
              >
                Đổi mật khẩu
              </button>
              <button
                onClick={() => setPwBannerDismissed(true)}
                className="rounded p-1 text-amber-700 hover:bg-amber-100"
                aria-label="Đóng thông báo"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 md:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {/* Cmd+K Command Palette */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 pt-20 p-4 backdrop-blur-[1px]"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Gõ MSSV, họ tên, mã nhóm hoặc tên đợt..."
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
              />
              <button
                onClick={() => setCmdOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto p-2 space-y-3">
              {searchResults.batches.length > 0 && (
                <div>
                  <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Đợt báo cáo
                  </div>
                  {searchResults.batches.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => {
                        router.push(`/batch?id=${b.id}`);
                        setCmdOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm hover:bg-indigo-50"
                    >
                      <span className="font-medium text-slate-800">{b.ten_dot}</span>
                      <span className="text-xs text-slate-500">
                        {b.trong_so_gvhd}/{b.trong_so_hd}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {searchResults.groups.length > 0 && (
                <div>
                  <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Nhóm đề tài
                  </div>
                  {searchResults.groups.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => {
                        router.push(`/batch/review?id=${n.dot_id}`);
                        setCmdOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-sky-50"
                    >
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
                        {n.ma_nhom}
                      </span>
                      <span className="truncate text-slate-700">{n.ten_de_tai}</span>
                    </button>
                  ))}
                </div>
              )}
              <div>
                <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Sinh viên (Xem Academic Timeline)
                </div>
                {searchResults.students.map((s) => (
                  <button
                    key={s.mssv}
                    onClick={() => {
                      openStudentTimeline(s.mssv);
                      setCmdOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm hover:bg-indigo-50"
                  >
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-indigo-600">
                        {s.mssv}
                      </span>
                      <span className="text-slate-800">
                        {s.ho_dem} {s.ten}
                      </span>
                    </span>
                    <span className="text-xs text-slate-500">
                      {s.lop} · {s.khoa_hoc}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <ChangePasswordModal
        open={changePwOpen}
        onClose={() => setChangePwOpen(false)}
        onSubmit={changePassword}
      />

      {/* Global Student Timeline Slide-over */}
      <StudentTimelineModal />

      {toastContainer}
    </div>
  );
}
