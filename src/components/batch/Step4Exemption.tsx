"use client";

import React, { useState } from "react";
import { Sparkles } from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { DotBaoCao } from "@/types";
import { BatchPermissionResult } from "@/lib/permissions";

export function Step4Exemption({
  dot,
  perms,
}: {
  dot: DotBaoCao;
  perms: BatchPermissionResult;
}) {
  const { state, updateBatch, updateLuot, bulkApplyExemption, pushToast } = useAppStore();
  const canEdit = dot.trang_thai !== "da_khoa" && perms.canManageBatch;
  const [pasteText, setPasteText] = useState("");

  const svMap = new Map(state.sinh_viens.map((s) => [s.mssv, s]));
  const exemptLuots = state.luot_bao_caos.filter(
    (l) => l.dot_id === dot.id && l.trang_thai_du_thi === "dac_cach"
  );

  const handleApply = () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean);
    const entries = lines
      .map((line) => {
        const cols = line.split(/\t|,|;/).map((x) => x.trim());
        const mssv = cols[0];
        const diem = Number((cols[1] || "").replace(",", "."));
        const so_qd = cols[2] || "";
        const loai = cols[3] || "";
        return { mssv, diem, so_qd, loai };
      })
      .filter((e) => e.mssv && !Number.isNaN(e.diem));
    if (entries.length === 0) {
      pushToast("Không có dòng hợp lệ (định dạng: MSSV, Điểm quy đổi, Số QĐ, Loại).", "warning");
      return;
    }
    const res = bulkApplyExemption(dot.id, entries);
    if (res.missing.length > 0) {
      pushToast(`Không tìm thấy MSSV trong đợt: ${res.missing.join(", ")}`, "warning");
    }
    setPasteText("");
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Số Tờ trình đặc cách</label>
          <input
            disabled={!canEdit}
            value={dot.so_to_trinh_dac_cach || ""}
            onChange={(e) => updateBatch(dot.id, { so_to_trinh_dac_cach: e.target.value })}
            placeholder="VD: 24/TTr-CNTT"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-violet-500 disabled:bg-slate-50"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Ngày Tờ trình</label>
          <input
            disabled={!canEdit}
            type="date"
            value={dot.ngay_to_trinh || ""}
            onChange={(e) => updateBatch(dot.id, { ngay_to_trinh: e.target.value })}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-violet-500 disabled:bg-slate-50"
          />
        </div>
      </div>

      {canEdit && (
        <div className="rounded-xl border border-violet-200 bg-violet-50/40 p-4 space-y-2.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-violet-900">
            <Sparkles className="h-4 w-4 text-violet-600" />
            Dán danh sách đặc cách nhanh từ Tờ trình / Excel
          </div>
          <p className="text-violet-700">
            Định dạng mỗi dòng: <code>MSSV, Điểm quy đổi, Số QĐ thành tích, Loại đặc cách</code>
          </p>
          <textarea
            rows={3}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="225120, 9.5, 88/QĐ-NCKH, Giải Nhất NCKH cấp Trường"
            className="w-full rounded-lg border border-violet-200 bg-white p-2.5 font-mono text-xs outline-none focus:border-violet-500"
          />
          <button
            onClick={handleApply}
            className="rounded-lg bg-violet-600 px-4 py-1.5 font-semibold text-white hover:bg-violet-700"
          >
            Áp dụng đặc cách
          </button>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase text-slate-500">
              <th className="px-4 py-3">MSSV</th>
              <th className="px-4 py-3">Họ và tên</th>
              <th className="px-4 py-3">Loại đặc cách</th>
              <th className="px-4 py-3">Số QĐ thành tích</th>
              <th className="px-4 py-3 w-32 text-center">Điểm quy đổi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {exemptLuots.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Đợt này hiện không có sinh viên đặc cách (được coi là hoàn thành bước 4).
                </td>
              </tr>
            ) : (
              exemptLuots.map((l) => {
                const sv = svMap.get(l.sinh_vien_mssv);
                return (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 font-mono text-violet-700 font-semibold">
                      {l.sinh_vien_mssv}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">
                      {sv ? `${sv.ho_dem} ${sv.ten}` : ""}
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        disabled={!canEdit}
                        value={l.dac_cach_loai || ""}
                        onChange={(e) => updateLuot(l.id, { dac_cach_loai: e.target.value })}
                        className="w-full rounded border border-slate-200 px-2 py-1 disabled:bg-slate-50"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        disabled={!canEdit}
                        value={l.dac_cach_so_qd || ""}
                        onChange={(e) => updateLuot(l.id, { dac_cach_so_qd: e.target.value })}
                        className="w-full rounded border border-slate-200 px-2 py-1 disabled:bg-slate-50"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <input
                        disabled={!canEdit}
                        type="number"
                        step="0.1"
                        min="0"
                        max="10"
                        value={l.dac_cach_diem_quy_doi ?? ""}
                        onChange={(e) =>
                          updateLuot(l.id, {
                            dac_cach_diem_quy_doi: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        className="w-20 rounded border border-slate-200 px-2 py-1 text-center font-mono font-bold disabled:bg-slate-50"
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
