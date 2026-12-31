"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  KeyRound,
  Lock,
  Plus,
  Unlock,
  UserPlus,
  X,
} from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { resolveSystemPermissions } from "@/lib/permissions";
import { exportRemunerationXlsx } from "@/lib/excelIO";
import { GiangVien, formatGVName } from "@/types";

export default function LecturersPage() {
  const {
    state,
    userAccounts,
    currentUser,
    updateLecturer,
    adminCreateLecturerAccount,
    adminResetPassword,
    adminToggleUser,
    pushToast,
  } = useAppStore();

  const [tab, setTab] = useState<"directory" | "remuneration">("directory");
  const [addOpen, setAddOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<GiangVien | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetSaving, setResetSaving] = useState(false);
  const [copiedPw, setCopiedPw] = useState(false);

  const [newGv, setNewGv] = useState({
    ma_gv: "",
    hoc_vi: "ThS",
    ho_ten: "",
    chuc_vu: "Giảng viên",
    don_vi: "Khoa CNTT",
    email: "",
    han_muc_sv: 10,
    co_the_lam_truong_tb: false,
    co_the_lam_thu_ky: true,
    password: "",
  });
  const [addError, setAddError] = useState("");
  const [addSaving, setAddSaving] = useState(false);

  const sysPerms = useMemo(
    () => resolveSystemPermissions(currentUser, state.dot_bao_caos, state.cai_dat),
    [currentUser, state.dot_bao_caos, state.cai_dat]
  );

  const accountMap = useMemo(() => {
    const map = new Map<string, (typeof userAccounts)[number]>();
    for (const acc of userAccounts) {
      if (acc.giang_vien_id) map.set(acc.giang_vien_id, acc);
    }
    return map;
  }, [userAccounts]);

  const dotMap = new Map(state.dot_bao_caos.map((d) => [d.id, d]));
  const dm = state.cai_dat.dinh_muc_thu_lao;

  const remunerationRows = state.giang_viens.map((gv) => {
    const hdTT = state.luot_bao_caos.filter(
      (l) =>
        l.gvhd_id === gv.id &&
        l.trang_thai_du_thi !== "hoan_rut" &&
        dotMap.get(l.dot_id)?.hoc_phan === "TT"
    ).length;
    const hdTN = state.luot_bao_caos.filter(
      (l) =>
        l.gvhd_id === gv.id &&
        l.trang_thai_du_thi !== "hoan_rut" &&
        dotMap.get(l.dot_id)?.hoc_phan === "TN"
    ).length;
    const seats = state.thanh_vien_hds.filter((tv) => tv.giang_vien_id === gv.id);
    const truongTB = seats.filter((s) => s.vai_tro === "truong_tieu_ban").length;
    const thuKy = seats.filter((s) => s.vai_tro === "thu_ky").length;
    const thanhVien = seats.filter((s) => s.vai_tro === "thanh_vien").length;
    const total =
      hdTT * dm.huong_dan_tt +
      hdTN * dm.huong_dan_tn +
      truongTB * dm.truong_tieu_ban +
      thuKy * dm.thu_ky +
      thanhVien * dm.thanh_vien;
    return { gv, hdTT, hdTN, truongTB, thuKy, thanhVien, total };
  });

  const grandTotal = remunerationRows.reduce((acc, r) => acc + r.total, 0);

  const handleCreateLecturer = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError("");
    setAddSaving(true);
    try {
      const res = await adminCreateLecturerAccount(newGv);
      if (!res.ok) {
        setAddError(res.error || "Không thể tạo tài khoản giảng viên.");
        return;
      }
      setAddOpen(false);
      setNewGv({
        ma_gv: "",
        hoc_vi: "ThS",
        ho_ten: "",
        chuc_vu: "Giảng viên",
        don_vi: "Khoa CNTT",
        email: "",
        han_muc_sv: 10,
        co_the_lam_truong_tb: false,
        co_the_lam_thu_ky: true,
        password: "",
      });
    } finally {
      setAddSaving(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError("");
    setResetSaving(true);
    try {
      const res = await adminResetPassword(resetTarget.id, resetPasswordVal);
      if (!res.ok) {
        setResetError(res.error || "Không thể đặt lại mật khẩu.");
        return;
      }
      setResetTarget(null);
      setResetPasswordVal("");
      setCopiedPw(false);
    } finally {
      setResetSaving(false);
    }
  };

  const handleCopyPw = async () => {
    if (!resetPasswordVal) return;
    try {
      await navigator.clipboard.writeText(resetPasswordVal);
      setCopiedPw(true);
      setTimeout(() => setCopiedPw(false), 1800);
    } catch {
      pushToast("Không sao chép được vào clipboard.", "warning");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Giảng viên & Bảng kê Thù lao</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {sysPerms.canManageLecturers
              ? "Quản lý danh mục giảng viên, tài khoản đăng nhập MySQL và cờ đủ điều kiện vai trò."
              : "Chế độ chỉ đọc danh mục giảng viên (chỉ Admin hệ thống được chỉnh sửa cờ vai trò)."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {tab === "directory" && sysPerms.canManageLecturers && (
            <button
              onClick={() => {
                setAddError("");
                setAddOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <UserPlus className="h-4 w-4" />
              Thêm giảng viên & tạo tài khoản
            </button>
          )}
          {tab === "remuneration" && (
            <button
              disabled={!sysPerms.canExportRemuneration}
              onClick={() => {
                exportRemunerationXlsx(
                  state.dot_bao_caos,
                  state.giang_viens,
                  state.luot_bao_caos,
                  state.tieu_bans,
                  state.thanh_vien_hds,
                  state.cai_dat
                );
                pushToast("Đã xuất file Bảng kê thù lao GV (.xlsx).", "success");
              }}
              title={
                sysPerms.canExportRemuneration
                  ? "Xuất Excel thù lao"
                  : "Chỉ Admin hoặc Trưởng Hội đồng được xuất bảng kê thù lao"
              }
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
                sysPerms.canExportRemuneration
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : "bg-slate-100 text-slate-400 cursor-not-allowed"
              }`}
            >
              {sysPerms.canExportRemuneration ? (
                <Download className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              Xuất Excel thù lao
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-1.5 rounded-xl border border-slate-200 bg-white p-2 w-fit text-xs">
        <button
          onClick={() => setTab("directory")}
          className={`rounded-lg px-3 py-1.5 font-semibold ${
            tab === "directory"
              ? "bg-indigo-50 text-indigo-700"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          Danh mục ({state.giang_viens.length} GV)
        </button>
        <button
          onClick={() => setTab("remuneration")}
          className={`rounded-lg px-3 py-1.5 font-semibold ${
            tab === "remuneration"
              ? "bg-emerald-50 text-emerald-700"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          Bảng kê thù lao tự động
        </button>
      </div>

      {tab === "directory" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase text-slate-500">
                <th className="px-4 py-3">Mã GV</th>
                <th className="px-4 py-3">Học vị & Họ tên</th>
                <th className="px-4 py-3">Chức vụ / Đơn vị</th>
                <th className="px-3 py-3 text-center">Hạn mức SV</th>
                <th className="px-3 py-3 text-center">Đủ ĐK Trưởng TB</th>
                <th className="px-3 py-3 text-center">Đủ ĐK Thư ký</th>
                {sysPerms.canManageLecturers && (
                  <th className="px-4 py-3">Tài khoản đăng nhập</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.giang_viens.map((gv) => {
                const acc = accountMap.get(gv.id);
                return (
                  <tr key={gv.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-2.5 font-mono font-semibold text-indigo-700">
                      {gv.ma_gv}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">
                      {formatGVName(gv)}
                      <div className="text-[11px] font-normal text-slate-400">{gv.email}</div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {gv.chuc_vu}
                      <div className="text-[11px] text-slate-400">{gv.don_vi}</div>
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono tabular-nums">
                      {gv.han_muc_sv}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        disabled={!sysPerms.canManageLecturers}
                        checked={gv.co_the_lam_truong_tb}
                        onChange={(e) =>
                          updateLecturer(gv.id, { co_the_lam_truong_tb: e.target.checked })
                        }
                        className="h-4 w-4 accent-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
                      />
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        disabled={!sysPerms.canManageLecturers}
                        checked={gv.co_the_lam_thu_ky}
                        onChange={(e) =>
                          updateLecturer(gv.id, { co_the_lam_thu_ky: e.target.checked })
                        }
                        className="h-4 w-4 accent-sky-600 disabled:cursor-not-allowed disabled:opacity-50"
                      />
                    </td>
                    {sysPerms.canManageLecturers && (
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              !acc
                                ? "border-slate-200 bg-slate-50 text-slate-500"
                                : acc.is_active
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-rose-200 bg-rose-50 text-rose-700"
                            }`}
                          >
                            {!acc ? "Chưa cấp TK" : acc.is_active ? "Hoạt động" : "Đã khóa"}
                          </span>
                          <button
                            onClick={() => {
                              setResetTarget(gv);
                              setResetPasswordVal("");
                              setResetError("");
                              setCopiedPw(false);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <KeyRound className="h-3 w-3" />
                            Đặt lại MK
                          </button>
                          {acc && (
                            <button
                              onClick={() => adminToggleUser(gv.id, !acc.is_active)}
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold ${
                                acc.is_active
                                  ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              }`}
                            >
                              {acc.is_active ? (
                                <>
                                  <Lock className="h-3 w-3" />
                                  Khóa
                                </>
                              ) : (
                                <>
                                  <Unlock className="h-3 w-3" />
                                  Mở
                                </>
                              )}
                            </button>
                          )}
                        </div>
                        {acc?.last_login_at && (
                          <div className="mt-1 text-[10px] text-slate-400">
                            Đăng nhập cuối: {acc.last_login_at}
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase text-slate-500">
                <th className="px-4 py-3">Giảng viên</th>
                <th className="px-3 py-3 text-center">HD TT (SV)</th>
                <th className="px-3 py-3 text-center">HD TN (SV)</th>
                <th className="px-3 py-3 text-center">Trưởng TB</th>
                <th className="px-3 py-3 text-center">Thư ký</th>
                <th className="px-3 py-3 text-center">Thành viên</th>
                <th className="px-4 py-3 text-right">Thành tiền (VNĐ)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {remunerationRows.map((r) => (
                <tr key={r.gv.id} className="hover:bg-slate-50/50">
                  <td className="px-4 py-2.5 font-medium text-slate-900">{formatGVName(r.gv)}</td>
                  <td className="px-3 py-2.5 text-center tabular-nums">{r.hdTT}</td>
                  <td className="px-3 py-2.5 text-center tabular-nums">{r.hdTN}</td>
                  <td className="px-3 py-2.5 text-center tabular-nums">{r.truongTB}</td>
                  <td className="px-3 py-2.5 text-center tabular-nums">{r.thuKy}</td>
                  <td className="px-3 py-2.5 text-center tabular-nums">{r.thanhVien}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {r.total.toLocaleString("vi-VN")}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold">
                <td colSpan={6} className="px-4 py-3 text-right text-slate-700">
                  Tổng cộng dự toán thù lao:
                </td>
                <td className="px-4 py-3 text-right font-mono text-sm text-emerald-700 tabular-nums">
                  {grandTotal.toLocaleString("vi-VN")} đ
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Create Lecturer + Account Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          onClick={() => setAddOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">
                Thêm giảng viên & cấp tài khoản
              </h2>
              <button
                onClick={() => setAddOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateLecturer} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mã GV *</label>
                  <input
                    required
                    value={newGv.ma_gv}
                    onChange={(e) => setNewGv((p) => ({ ...p, ma_gv: e.target.value }))}
                    placeholder="GV14"
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Học vị</label>
                  <input
                    value={newGv.hoc_vi}
                    onChange={(e) => setNewGv((p) => ({ ...p, hoc_vi: e.target.value }))}
                    placeholder="ThS / TS / PGS.TS"
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Họ và tên *</label>
                <input
                  required
                  value={newGv.ho_ten}
                  onChange={(e) => setNewGv((p) => ({ ...p, ho_ten: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Chức vụ</label>
                  <input
                    value={newGv.chuc_vu}
                    onChange={(e) => setNewGv((p) => ({ ...p, chuc_vu: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bộ môn / Đơn vị</label>
                  <input
                    value={newGv.don_vi}
                    onChange={(e) => setNewGv((p) => ({ ...p, don_vi: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email đăng nhập *</label>
                  <input
                    required
                    type="email"
                    value={newGv.email}
                    onChange={(e) => setNewGv((p) => ({ ...p, email: e.target.value }))}
                    placeholder="gv@truong.edu.vn"
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Hạn mức SV</label>
                  <input
                    type="number"
                    min={1}
                    value={newGv.han_muc_sv}
                    onChange={(e) =>
                      setNewGv((p) => ({ ...p, han_muc_sv: Number(e.target.value) || 10 }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Mật khẩu khởi tạo (tối thiểu 6 ký tự) *
                </label>
                <input
                  required
                  type="text"
                  minLength={6}
                  value={newGv.password}
                  onChange={(e) => setNewGv((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Nhập mật khẩu ban đầu để gửi cho giảng viên"
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono"
                />
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={newGv.co_the_lam_truong_tb}
                    onChange={(e) =>
                      setNewGv((p) => ({ ...p, co_the_lam_truong_tb: e.target.checked }))
                    }
                    className="h-4 w-4 accent-indigo-600"
                  />
                  Đủ ĐK làm Trưởng TB
                </label>
                <label className="inline-flex items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={newGv.co_the_lam_thu_ky}
                    onChange={(e) =>
                      setNewGv((p) => ({ ...p, co_the_lam_thu_ky: e.target.checked }))
                    }
                    className="h-4 w-4 accent-sky-600"
                  />
                  Đủ ĐK làm Thư ký
                </label>
              </div>
              {addError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-medium text-rose-700">
                  {addError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={addSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {addSaving ? "Đang tạo..." : "Lưu & tạo tài khoản"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          onClick={() => setResetTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-slate-900">Đặt lại mật khẩu</h2>
              <button
                onClick={() => setResetTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 mb-3">
              Giảng viên: <b>{formatGVName(resetTarget)}</b> ({resetTarget.email})
            </p>
            <form onSubmit={handleResetPassword} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Mật khẩu mới (tối thiểu 6 ký tự)
                </label>
                <div className="flex gap-2">
                  <input
                    required
                    minLength={6}
                    type="text"
                    value={resetPasswordVal}
                    onChange={(e) => setResetPasswordVal(e.target.value)}
                    placeholder="Nhập mật khẩu mới..."
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleCopyPw}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    {copiedPw ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    Copy
                  </button>
                </div>
              </div>
              {resetError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-medium text-rose-700">
                  {resetError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={resetSaving}
                  className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {resetSaving ? "Đang lưu..." : "Xác nhận đặt lại"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
