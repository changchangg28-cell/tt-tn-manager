"use client";

import React, { useState } from "react";
import { Download, FileSpreadsheet, FileText, Lock, PackageCheck } from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { CheDoDacCachQD, DotBaoCao, VAI_TRO_HD_LABEL, formatGVName } from "@/types";
import { BatchPermissionResult } from "@/lib/permissions";
import { computeLuotResult, formatScore } from "@/lib/scoring";
import {
  exportScoreboardXlsx,
  exportSubcommitteeScoreboardXlsx,
} from "@/lib/excelIO";
import {
  downloadDefensePackZip,
  generateQDCongNhanDocx,
  generateQDHoiDongDocx,
} from "@/lib/docExport";

export function Step5Documents({
  dot,
  perms,
}: {
  dot: DotBaoCao;
  perms: BatchPermissionResult;
}) {
  const { state, updateBatch, pushToast } = useAppStore();
  const canEdit = dot.trang_thai !== "da_khoa" && perms.canManageBatch;
  const [previewTab, setPreviewTab] = useState<"qd_hd" | "qd_cn">("qd_hd");

  const svMap = new Map(state.sinh_viens.map((s) => [s.mssv, s]));
  const gvMap = new Map(state.giang_viens.map((g) => [g.id, g]));
  const nhoms = state.nhom_de_tais.filter((n) => n.dot_id === dot.id);
  const nhomMap = new Map(nhoms.map((n) => [n.id, n]));
  const allTieuBans = state.tieu_bans
    .filter((t) => t.dot_id === dot.id)
    .sort((a, b) => a.thu_tu - b.thu_tu);
  const visibleTBs =
    perms.visibleTieuBanIds === "all"
      ? allTieuBans
      : allTieuBans.filter(
          (t) => perms.visibleTieuBanIds !== "all" && perms.visibleTieuBanIds.has(t.id)
        );
  const tbMap = new Map(allTieuBans.map((t) => [t.id, t]));

  const luotsAll = state.luot_bao_caos.filter(
    (l) => l.dot_id === dot.id && l.trang_thai_du_thi !== "hoan_rut"
  );
  const luots =
    perms.visibleTieuBanIds === "all"
      ? luotsAll
      : luotsAll.filter(
          (l) =>
            l.tieu_ban_id &&
            perms.visibleTieuBanIds !== "all" &&
            perms.visibleTieuBanIds.has(l.tieu_ban_id)
        );

  const hasExempt = luotsAll.some((l) => l.trang_thai_du_thi === "dac_cach");
  const exemptMode = dot.snapshot_cai_dat.dac_cach_hien_trong_qd_hd;

  const mainQDHDLuots =
    exemptMode === "chung_co_ghi_chu"
      ? luots
      : luots.filter((l) => l.trang_thai_du_thi !== "dac_cach");
  const exemptLuots = luots.filter((l) => l.trang_thai_du_thi === "dac_cach");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Control Panel */}
      <div className="lg:col-span-5 space-y-4">
        {perms.canManageBatch && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-900">Thông tin số & ngày Quyết định</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Số QĐ Hội đồng</label>
                <input
                  disabled={!canEdit}
                  value={dot.so_qd_hoi_dong || ""}
                  onChange={(e) => updateBatch(dot.id, { so_qd_hoi_dong: e.target.value })}
                  placeholder="142/QĐ-ĐHCNTT"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Ngày ký QĐ HĐ</label>
                <input
                  disabled={!canEdit}
                  type="date"
                  value={dot.ngay_qd_hoi_dong || ""}
                  onChange={(e) => updateBatch(dot.id, { ngay_qd_hoi_dong: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Số QĐ Công nhận</label>
                <input
                  disabled={!canEdit}
                  value={dot.so_qd_cong_nhan || ""}
                  onChange={(e) => updateBatch(dot.id, { so_qd_cong_nhan: e.target.value })}
                  placeholder="189/QĐ-ĐHCNTT"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Ngày ký QĐ CN</label>
                <input
                  disabled={!canEdit}
                  type="date"
                  value={dot.ngay_qd_cong_nhan || ""}
                  onChange={(e) => updateBatch(dot.id, { ngay_qd_cong_nhan: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <label className="block font-medium text-slate-600 mb-1">
                Hiển thị SV đặc cách trong QĐ Hội đồng
              </label>
              <select
                disabled={!canEdit}
                value={exemptMode}
                onChange={(e) =>
                  updateBatch(dot.id, {
                    snapshot_cai_dat: {
                      ...dot.snapshot_cai_dat,
                      dac_cach_hien_trong_qd_hd: e.target.value as CheDoDacCachQD,
                    },
                  })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 disabled:bg-slate-50"
              >
                <option value="chung_co_ghi_chu">Có tên chung + Ghi chú &quot;Đặc cách theo QĐ số...&quot;</option>
                <option value="tach_muc_rieng">Tách mục riêng phía dưới QĐ Hội đồng</option>
                <option value="chi_qd_cong_nhan">Chỉ đưa vào QĐ Công nhận điểm</option>
              </select>
            </div>
          </div>
        )}

        {/* Granular Export Buttons */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Xuất file theo quyền của bạn</h3>
          </div>

          {/* Per-Subcommittee Excel Exports */}
          {visibleTBs.map((tb) => {
            const allowed = perms.canExportSubcommitteeScores(tb.id);
            return (
              <button
                key={tb.id}
                disabled={!allowed}
                onClick={() => {
                  exportSubcommitteeScoreboardXlsx(
                    dot,
                    tb,
                    state.nhom_de_tais,
                    state.luot_bao_caos,
                    state.sinh_viens,
                    state.giang_viens,
                    state.thanh_vien_hds,
                    state.diem_thanh_vien_hds,
                    state.cai_dat
                  );
                  pushToast(`Đã tải Bảng điểm ${tb.ten_tieu_ban} (.xlsx).`, "success");
                }}
                className="flex w-full items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/40 px-3 py-2.5 font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-45 disabled:bg-slate-50 disabled:border-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed"
              >
                <span className="flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  Bảng điểm {tb.ten_tieu_ban} (.xlsx)
                </span>
                {allowed ? <Download className="h-4 w-4" /> : <Lock className="h-3.5 w-3.5" />}
              </button>
            );
          })}

          {/* Whole Batch Excel Export */}
          <button
            disabled={!perms.canExportBatchScores}
            onClick={() => {
              exportScoreboardXlsx(
                dot,
                state.nhom_de_tais,
                state.luot_bao_caos,
                state.sinh_viens,
                state.giang_viens,
                state.tieu_bans,
                state.thanh_vien_hds,
                state.diem_thanh_vien_hds,
                state.cai_dat
              );
              pushToast("Đã tải Bảng điểm toàn đợt (.xlsx công thức thật).", "success");
            }}
            className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <span className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Bảng điểm toàn đợt & Hồ sơ Drive (.xlsx)
            </span>
            {perms.canExportBatchScores ? <Download className="h-4 w-4 text-slate-400" /> : <Lock className="h-3.5 w-3.5 text-slate-400" />}
          </button>

          {/* Word Decision Exports */}
          <button
            disabled={!perms.canExportDecisions}
            onClick={async () => {
              await generateQDHoiDongDocx(
                dot,
                state.nhom_de_tais,
                state.luot_bao_caos,
                state.sinh_viens,
                state.giang_viens,
                state.tieu_bans,
                state.thanh_vien_hds
              );
              pushToast("Đã tải QĐ thành lập hội đồng (.docx).", "success");
            }}
            className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <span className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-indigo-600" />
              QĐ thành lập hội đồng (.docx)
            </span>
            {perms.canExportDecisions ? <Download className="h-4 w-4 text-slate-400" /> : <Lock className="h-3.5 w-3.5 text-slate-400" />}
          </button>

          <button
            disabled={!perms.canExportDecisions}
            onClick={async () => {
              await generateQDCongNhanDocx(
                dot,
                state.nhom_de_tais,
                state.luot_bao_caos,
                state.sinh_viens,
                state.giang_viens,
                state.diem_thanh_vien_hds,
                state.cai_dat
              );
              pushToast("Đã tải QĐ công nhận điểm (.docx).", "success");
            }}
            className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <span className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-violet-600" />
              QĐ công nhận điểm (.docx)
            </span>
            {perms.canExportDecisions ? <Download className="h-4 w-4 text-slate-400" /> : <Lock className="h-3.5 w-3.5 text-slate-400" />}
          </button>

          <button
            disabled={!perms.canExportDecisions || !perms.canExportBatchScores}
            onClick={async () => {
              await downloadDefensePackZip(
                dot,
                state.nhom_de_tais,
                state.luot_bao_caos,
                state.sinh_viens,
                state.giang_viens,
                state.tieu_bans,
                state.thanh_vien_hds,
                state.diem_thanh_vien_hds,
                state.cai_dat
              );
              pushToast("Đã đóng gói và tải trọn bộ hồ sơ (.zip).", "success");
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <PackageCheck className="h-4 w-4" />
            Tải trọn bộ hồ sơ đợt (.ZIP)
          </button>

          {!perms.canExportBatchScores && (
            <p className="text-[11px] text-slate-500 pt-1">
              * Các nút có biểu tượng khóa được cấu hình trong <b>Cài đặt & Phân quyền</b> bởi Admin.
            </p>
          )}
        </div>
      </div>

      {/* Right Live Document Preview */}
      <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2">
          <div className="flex gap-1">
            <button
              onClick={() => setPreviewTab("qd_hd")}
              className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                previewTab === "qd_hd"
                  ? "bg-white text-indigo-700 shadow-sm border border-slate-200"
                  : "text-slate-600"
              }`}
            >
              Xem trước QĐ Hội đồng
            </button>
            <button
              onClick={() => setPreviewTab("qd_cn")}
              className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                previewTab === "qd_cn"
                  ? "bg-white text-indigo-700 shadow-sm border border-slate-200"
                  : "text-slate-600"
              }`}
            >
              Xem trước QĐ Công nhận
            </button>
          </div>
          <span className="text-[11px] text-slate-400">Bản xem trước theo phạm vi quyền</span>
        </div>

        <div className="p-6 text-[11px] leading-relaxed font-serif text-slate-900 max-h-[640px] overflow-y-auto space-y-3">
          <div className="grid grid-cols-2 text-center gap-4 border-b border-slate-100 pb-3">
            <div>
              <div>{dot.snapshot_cai_dat.the_thuc_qd.co_quan_chu_quan}</div>
              <div className="font-bold">{dot.snapshot_cai_dat.the_thuc_qd.ten_truong}</div>
              <div className="mt-1 italic">
                Số:{" "}
                {previewTab === "qd_hd"
                  ? dot.so_qd_hoi_dong || ".../QĐ-..."
                  : dot.so_qd_cong_nhan || ".../QĐ-..."}
              </div>
            </div>
            <div>
              <div className="font-bold">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
              <div className="font-bold underline">Độc lập - Tự do - Hạnh phúc</div>
              <div className="mt-1 italic">
                {dot.snapshot_cai_dat.the_thuc_qd.dia_danh}, ngày{" "}
                {previewTab === "qd_hd"
                  ? dot.ngay_qd_hoi_dong || "..."
                  : dot.ngay_qd_cong_nhan || "..."}
              </div>
            </div>
          </div>

          <div className="text-center space-y-1">
            <div className="text-sm font-bold">QUYẾT ĐỊNH</div>
            <div className="font-bold">
              Về việc {previewTab === "qd_hd" ? "thành lập Hội đồng chấm" : "công nhận điểm"}{" "}
              {dot.hoc_phan === "TN" ? "Tốt nghiệp" : "Thực tập"} — {dot.ten_dot}
            </div>
          </div>

          {previewTab === "qd_cn" && hasExempt && (
            <div className="italic text-violet-700 font-semibold">
              Căn cứ Tờ trình đặc cách số {dot.so_to_trinh_dac_cach || "..."} ngày{" "}
              {dot.ngay_to_trinh || "..."};
            </div>
          )}

          {previewTab === "qd_hd" ? (
            <div className="space-y-3">
              {visibleTBs.map((tb) => {
                const mems = state.thanh_vien_hds.filter((m) => m.tieu_ban_id === tb.id);
                return (
                  <div key={tb.id}>
                    <div className="font-bold mb-1">
                      {tb.ten_tieu_ban} (Phòng {tb.phong || "..."} · {tb.ngay_bao_ve || "..."})
                    </div>
                    <table className="w-full border-collapse border border-slate-400 text-[10px]">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-400 px-1.5 py-1">Học vị</th>
                          <th className="border border-slate-400 px-1.5 py-1">Họ tên</th>
                          <th className="border border-slate-400 px-1.5 py-1">Vai trò</th>
                        </tr>
                      </thead>
                      <tbody>
                        {mems.map((m) => (
                          <tr key={m.id}>
                            <td className="border border-slate-400 px-1.5 py-0.5">{m.snapshot_hoc_vi}</td>
                            <td className="border border-slate-400 px-1.5 py-0.5">{m.snapshot_ho_ten}</td>
                            <td className="border border-slate-400 px-1.5 py-0.5">{VAI_TRO_HD_LABEL[m.vai_tro]}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })}

              <table className="w-full border-collapse border border-slate-400 text-[10px]">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-400 px-1.5 py-1">Nhóm</th>
                    <th className="border border-slate-400 px-1.5 py-1">MSSV</th>
                    <th className="border border-slate-400 px-1.5 py-1">Họ tên</th>
                    <th className="border border-slate-400 px-1.5 py-1">Tiểu ban</th>
                    <th className="border border-slate-400 px-1.5 py-1">Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {mainQDHDLuots.map((l) => {
                    const sv = svMap.get(l.sinh_vien_mssv);
                    const nhom = l.nhom_de_tai_id ? nhomMap.get(l.nhom_de_tai_id) : undefined;
                    const tb = l.tieu_ban_id ? tbMap.get(l.tieu_ban_id) : undefined;
                    const isDC = l.trang_thai_du_thi === "dac_cach";
                    return (
                      <tr key={l.id} className={isDC ? "bg-violet-50 text-violet-900" : ""}>
                        <td className="border border-slate-400 px-1.5 py-0.5">{nhom?.ma_nhom}</td>
                        <td className="border border-slate-400 px-1.5 py-0.5">{l.sinh_vien_mssv}</td>
                        <td className="border border-slate-400 px-1.5 py-0.5">{sv ? `${sv.ho_dem} ${sv.ten}` : ""}</td>
                        <td className="border border-slate-400 px-1.5 py-0.5">{tb?.ten_tieu_ban || "—"}</td>
                        <td className="border border-slate-400 px-1.5 py-0.5">
                          {isDC ? `Đặc cách theo QĐ số ${l.dac_cach_so_qd || "..."}` : ""}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {exemptMode === "tach_muc_rieng" && exemptLuots.length > 0 && (
                <div className="text-violet-900">
                  <div className="font-bold mb-1">
                    Mục riêng: Sinh viên được đặc cách ({exemptLuots.length})
                  </div>
                  {exemptLuots.map((l) => (
                    <div key={l.id}>
                      • {l.sinh_vien_mssv} — {svMap.get(l.sinh_vien_mssv)?.ho_dem}{" "}
                      {svMap.get(l.sinh_vien_mssv)?.ten} (QĐ số {l.dac_cach_so_qd})
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <table className="w-full border-collapse border border-slate-400 text-[10px]">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 px-1 py-1">MSSV</th>
                  <th className="border border-slate-400 px-1 py-1">Họ tên</th>
                  <th className="border border-slate-400 px-1 py-1">GVHD</th>
                  <th className="border border-slate-400 px-1 py-1">Đ.GVHD</th>
                  <th className="border border-slate-400 px-1 py-1">Đ.HĐ</th>
                  <th className="border border-slate-400 px-1 py-1">Tổng</th>
                  <th className="border border-slate-400 px-1 py-1">KQ</th>
                  <th className="border border-slate-400 px-1 py-1">Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {luots.map((l) => {
                  const sv = svMap.get(l.sinh_vien_mssv);
                  const gv = l.gvhd_id ? gvMap.get(l.gvhd_id) : undefined;
                  const res = computeLuotResult(l, dot, state.diem_thanh_vien_hds, state.cai_dat);
                  const isDC = l.trang_thai_du_thi === "dac_cach";
                  return (
                    <tr key={l.id} className={isDC ? "bg-violet-50 text-violet-900" : ""}>
                      <td className="border border-slate-400 px-1 py-0.5">{l.sinh_vien_mssv}</td>
                      <td className="border border-slate-400 px-1 py-0.5">{sv ? `${sv.ho_dem} ${sv.ten}` : ""}</td>
                      <td className="border border-slate-400 px-1 py-0.5">{formatGVName(gv)}</td>
                      <td className="border border-slate-400 px-1 py-0.5 text-center">{formatScore(l.diem_gvhd, 1)}</td>
                      <td className="border border-slate-400 px-1 py-0.5 text-center">{formatScore(res.diem_hd_exact, 2)}</td>
                      <td className="border border-slate-400 px-1 py-0.5 text-center font-bold">{formatScore(res.diem_tong, 1)}</td>
                      <td className="border border-slate-400 px-1 py-0.5 text-center">
                        {res.ket_qua === "dat" ? "Đạt" : res.ket_qua === "khong_dat" ? "Không đạt" : "—"}
                      </td>
                      <td className="border border-slate-400 px-1 py-0.5">
                        {isDC
                          ? `Đặc cách theo QĐ số ${l.dac_cach_so_qd || "..."}`
                          : l.trang_thai_du_thi === "vang"
                          ? "Vắng"
                          : ""}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
