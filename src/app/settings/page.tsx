"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { Download, RotateCcw, ShieldAlert, ShieldCheck, Upload } from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { normalizePermissionMatrix } from "@/lib/permissions";
import {
  CheDoDacCachQD,
  CheDoTienQuyet,
  PERMISSION_ROLE_LABEL,
  PermissionRoleKey,
  RolePermissionSet,
} from "@/types";

const ROLE_ORDER: PermissionRoleKey[] = [
  "truong_hoi_dong",
  "truong_tieu_ban",
  "thu_ky",
  "thanh_vien",
];

const PERM_COLUMNS: Array<{ key: keyof RolePermissionSet; label: string; desc: string }> = [
  { key: "xuat_file_diem", label: "Xuất file điểm", desc: "Xuất .xlsx bảng điểm / biên bản" },
  { key: "xuat_quyet_dinh", label: "Xuất quyết định", desc: "QĐ HĐ, QĐ Công nhận (.docx)" },
  { key: "nhap_ho_diem_tb", label: "Nhập hộ điểm TB", desc: "Nhập điểm thay thành viên khác" },
  { key: "quan_ly_dot", label: "Quản lý đợt", desc: "Sửa DS, phân tiểu ban, đặc cách" },
  { key: "khoa_dot", label: "Khóa đợt", desc: "Chốt/khóa đợt (mở khóa chỉ Admin)" },
];

export default function SettingsPage() {
  const {
    state,
    currentUser,
    updateSettings,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
    pushToast,
  } = useAppStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const cd = state.cai_dat;
  const matrix = normalizePermissionMatrix(cd.phan_quyen);

  if (currentUser.mode !== "admin") {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-amber-200 bg-amber-50 p-8 text-center space-y-3">
        <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
        <h1 className="text-base font-bold text-slate-900">Chỉ Admin hệ thống được truy cập Cài đặt</h1>
        <p className="text-xs text-slate-600">
          Trang cấu hình ma trận phân quyền, chính sách điểm, sao lưu JSON và Audit Log chỉ dành cho{" "}
          <b>Admin hệ thống</b>.
        </p>
        <Link
          href="/batches"
          className="inline-flex items-center rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          Quay lại Đợt báo cáo
        </Link>
      </div>
    );
  }

  const togglePermission = (role: PermissionRoleKey, permKey: keyof RolePermissionSet) => {
    const nextMatrix = {
      ...matrix,
      [role]: {
        ...matrix[role],
        [permKey]: !matrix[role][permKey],
      },
    };
    updateSettings({ phan_quyen: nextMatrix });
    pushToast(
      `Đã ${nextMatrix[role][permKey] ? "BẬT" : "TẮT"} quyền "${PERM_COLUMNS.find((c) => c.key === permKey)?.label}" cho ${PERMISSION_ROLE_LABEL[role]}.`,
      "info"
    );
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importBackupJson(text);
    if (!res.ok) pushToast(res.message, "error");
    e.target.value = "";
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Cài đặt, Phân quyền RBAC & Audit Log</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Quản lý ma trận phân quyền 2 tầng (áp dụng ngay lập tức), quy tắc chấm điểm mặc định và sao lưu dữ liệu.
        </p>
      </div>

      {/* RBAC Matrix Card */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 bg-indigo-50/50 px-5 py-3.5">
          <ShieldCheck className="h-4 w-4 text-indigo-600" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Ma trận Phân quyền theo Vai trò (2 tầng)</h2>
            <p className="text-[11px] text-slate-500">
              Admin luôn có toàn quyền (kể cả mở khóa đợt). Một giảng viên kiêm nhiều vai trò (VD: Trưởng Hội đồng + Trưởng tiểu ban) sẽ nhận <b>hợp quyền (UNION)</b>.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase text-slate-500">
                <th className="px-4 py-3 min-w-[160px]">Vai trò</th>
                {PERM_COLUMNS.map((col) => (
                  <th key={col.key} className="px-3 py-3 text-center">
                    <div>{col.label}</div>
                    <div className="font-normal normal-case text-[10px] text-slate-400">{col.desc}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ROLE_ORDER.map((role) => (
                <tr key={role} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {PERMISSION_ROLE_LABEL[role]}
                    {role === "truong_hoi_dong" && (
                      <div className="text-[10px] font-normal text-amber-700">Cấp đợt báo cáo</div>
                    )}
                    {role !== "truong_hoi_dong" && (
                      <div className="text-[10px] font-normal text-slate-400">Cấp tiểu ban</div>
                    )}
                  </td>
                  {PERM_COLUMNS.map((col) => (
                    <td key={col.key} className="px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={matrix[role][col.key]}
                        onChange={() => togglePermission(role, col.key)}
                        aria-label={`${PERMISSION_ROLE_LABEL[role]} - ${col.label}`}
                        className="h-4 w-4 cursor-pointer accent-indigo-600"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rules Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 text-xs">
        <h2 className="text-sm font-semibold text-slate-900">Quy tắc chấm điểm & Chính sách (A1, A2, A3)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium text-slate-600 mb-1">Điểm đạt mặc định</label>
            <input
              type="number"
              step="0.1"
              value={cd.diem_dat}
              onChange={(e) => updateSettings({ diem_dat: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-600 mb-1">Ngưỡng cảnh báo lệch điểm HĐ (Δ)</label>
            <input
              type="number"
              step="0.1"
              value={cd.nguong_canh_bao_lech_hd}
              onChange={(e) => updateSettings({ nguong_canh_bao_lech_hd: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
            />
          </div>
          <label className="flex items-center gap-2 sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-3 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={cd.bat_diem_liet_thanh_phan}
              onChange={(e) => updateSettings({ bat_diem_liet_thanh_phan: e.target.checked })}
              className="h-4 w-4 accent-indigo-600"
            />
            Bật kiểm tra điểm liệt từng thành phần (GVHD &lt; {cd.nguong_diem_liet_gvhd} hoặc HĐ &lt; {cd.nguong_diem_liet_hd} → Không đạt)
          </label>
          <div>
            <label className="block font-medium text-slate-600 mb-1">SV đặc cách trong QĐ Hội đồng</label>
            <select
              value={cd.dac_cach_hien_trong_qd_hd}
              onChange={(e) => updateSettings({ dac_cach_hien_trong_qd_hd: e.target.value as CheDoDacCachQD })}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
            >
              <option value="chung_co_ghi_chu">Có tên chung + Ghi chú (Mặc định)</option>
              <option value="tach_muc_rieng">Tách mục riêng trong QĐ HĐ</option>
              <option value="chi_qd_cong_nhan">Chỉ đưa vào QĐ Công nhận điểm</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-600 mb-1">Kiểm tra tiên quyết Đạt TT trước TN</label>
            <select
              value={cd.kiem_tra_tien_quyet_tt_truoc_tn}
              onChange={(e) => updateSettings({ kiem_tra_tien_quyet_tt_truoc_tn: e.target.value as CheDoTienQuyet })}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
            >
              <option value="canh_bao">Chỉ cảnh báo (Mặc định)</option>
              <option value="chan_cung">Chặn cứng</option>
              <option value="khong_kiem_tra">Không kiểm tra</option>
            </select>
          </div>
        </div>
      </div>

      {/* Backup & Restore */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
        <h2 className="text-sm font-semibold text-slate-900">Sao lưu & Phục hồi dữ liệu</h2>
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={exportBackupJson}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 font-semibold text-white hover:bg-indigo-700"
          >
            <Download className="h-4 w-4" />
            Xuất Backup JSON (v1.2.0)
          </button>
          <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleRestore} />
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" />
            Khôi phục từ JSON
          </button>
          <button
            onClick={() => {
              if (window.confirm("Bạn chắc chắn muốn đặt lại toàn bộ dữ liệu mẫu? Mọi chỉnh sửa cục bộ sẽ mất.")) {
                resetDemoData();
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 font-semibold text-rose-700 hover:bg-rose-100"
          >
            <RotateCcw className="h-4 w-4" />
            Đặt lại dữ liệu mẫu
          </button>
        </div>
      </div>

      {/* Audit Log */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-900">
          Nhật ký chỉnh sửa (Audit Log — {state.audit_logs.length} bản ghi gần nhất)
        </div>
        <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto text-xs">
          {state.audit_logs.map((log) => (
            <div key={log.id} className="px-5 py-3 flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                    {log.hanh_dong}
                  </span>
                  <span className="font-medium text-slate-800">{log.doi_tuong}</span>
                </div>
                <div className="text-slate-600">{log.chi_tiet}</div>
                {log.ly_do && (
                  <div className="text-amber-700 font-medium">Lý do: {log.ly_do}</div>
                )}
              </div>
              <div className="text-right text-[11px] text-slate-400 shrink-0">
                <div>{log.actor}</div>
                <div>{new Date(log.thoi_gian).toLocaleString("vi-VN")}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
