"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ClipboardPaste,
  Download,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import {
  DotBaoCao,
  LuotBaoCao,
  TRANG_THAI_DU_THI_LABEL,
  TrangThaiDuThi,
  VAI_TRO_HD_LABEL,
} from "@/types";
import { BatchPermissionResult } from "@/lib/permissions";
import { computeLuotResult, formatScore, roundHalfUp } from "@/lib/scoring";
import { exportSubcommitteeScoreboardXlsx } from "@/lib/excelIO";

export function Step3Grading({
  dot,
  perms,
}: {
  dot: DotBaoCao;
  perms: BatchPermissionResult;
}) {
  const {
    state,
    updateLuot,
    setMemberScore,
    removeMemberScore,
    applyScoreToWholeGroup,
    openStudentTimeline,
    pushToast,
  } = useAppStore();

  const locked = dot.trang_thai === "da_khoa";
  const canEditBatchLevel = !locked && perms.canManageBatch;

  const [filterWarnOnly, setFilterWarnOnly] = useState(false);
  const [activeRubricLuot, setActiveRubricLuot] = useState<LuotBaoCao | null>(null);
  const [rubricScores, setRubricScores] = useState<Record<string, number>>({});
  const [rubricTargetMember, setRubricTargetMember] = useState<string>("");
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteText, setPasteText] = useState("");

  const allTieuBans = state.tieu_bans
    .filter((t) => t.dot_id === dot.id)
    .sort((a, b) => a.thu_tu - b.thu_tu);
  const exportableTBs = allTieuBans.filter((tb) => {
    const visible =
      perms.visibleTieuBanIds === "all" || perms.visibleTieuBanIds.has(tb.id);
    return visible && perms.canExportSubcommitteeScores(tb.id);
  });

  const allNhoms = state.nhom_de_tais.filter((n) => n.dot_id === dot.id);
  const visibleNhoms =
    perms.visibleTieuBanIds === "all"
      ? allNhoms
      : allNhoms.filter(
          (n) =>
            n.tieu_ban_id &&
            perms.visibleTieuBanIds !== "all" &&
            perms.visibleTieuBanIds.has(n.tieu_ban_id)
        );

  const luots = state.luot_bao_caos.filter((l) => l.dot_id === dot.id);
  const svMap = new Map(state.sinh_viens.map((s) => [s.mssv, s]));
  const tbMap = new Map(allTieuBans.map((t) => [t.id, t]));
  const rubric =
    state.rubrics.find((r) => r.id === dot.rubric_hd_id) ||
    state.rubrics.find((r) => r.hoc_phan === dot.hoc_phan);

  const parseScoreInput = (val: string): number | null => {
    const clean = val.trim().replace(",", ".");
    if (!clean) return null;
    const num = Number(clean);
    if (Number.isNaN(num)) return null;
    return Math.min(10, Math.max(0, num));
  };

  // Load saved rubric detail for (luotId, thanhVienId) instead of resetting to 7.5
  const loadRubricForMember = (luotId: string, thanhVienId: string) => {
    const saved = state.diem_thanh_vien_hds.find(
      (d) => d.luot_id === luotId && d.thanh_vien_id === thanhVienId
    );
    const next: Record<string, number> = {};
    rubric?.tieu_chi.forEach((c) => {
      if (saved?.chi_tiet_rubric && saved.chi_tiet_rubric[c.id] !== undefined) {
        next[c.id] = saved.chi_tiet_rubric[c.id];
      } else if (saved) {
        next[c.id] = saved.diem;
      } else {
        next[c.id] = 7.5;
      }
    });
    setRubricScores(next);
  };

  const openRubricDrawer = (l: LuotBaoCao) => {
    const tbMembers = state.thanh_vien_hds.filter((m) => m.tieu_ban_id === l.tieu_ban_id);
    const gradableMembers = tbMembers.filter((m) => perms.canGradeMemberId(m.id));
    const preferred = gradableMembers[0]?.id || tbMembers[0]?.id || "";
    setRubricTargetMember(preferred);
    loadRubricForMember(l.id, preferred);
    setActiveRubricLuot(l);
  };

  const rubricWeightedAvg = () => {
    if (!rubric) return 0;
    const total = rubric.tieu_chi.reduce(
      (acc, c) => acc + (rubricScores[c.id] ?? 0) * (c.trong_so / 100),
      0
    );
    return roundHalfUp(total, 2);
  };

  const handleBulkPaste = () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean);
    let updated = 0;
    for (const line of lines) {
      const cols = line.split(/\t|,|;/).map((x) => x.trim());
      const mssv = cols[0];
      const l = luots.find((x) => x.sinh_vien_mssv === mssv);
      if (!l) continue;
      const gvhd = cols[1] !== undefined ? parseScoreInput(cols[1]) : l.diem_gvhd;
      const hd = cols[2] !== undefined ? parseScoreInput(cols[2]) : l.diem_hd_nhap_tay;
      updateLuot(l.id, { diem_gvhd: gvhd, diem_hd_nhap_tay: hd });
      updated++;
    }
    pushToast(`Đã dán điểm cho ${updated} sinh viên.`, updated > 0 ? "success" : "warning");
    setShowPasteModal(false);
    setPasteText("");
  };

  const displayedNhoms = visibleNhoms.filter((n) => {
    if (!filterWarnOnly) return true;
    return luots
      .filter((l) => l.nhom_de_tai_id === n.id)
      .some((l) =>
        computeLuotResult(l, dot, state.diem_thanh_vien_hds, state.cai_dat).canh_bao_lech_hd
      );
  });

  const existingActiveScore =
    activeRubricLuot && rubricTargetMember
      ? state.diem_thanh_vien_hds.find(
          (d) =>
            d.luot_id === activeRubricLuot.id && d.thanh_vien_id === rubricTargetMember
        )
      : undefined;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 border border-indigo-100 tabular-nums">
            GVHD {dot.trong_so_gvhd}% · HĐ {dot.trong_so_hd}%
          </span>
          <span className="text-slate-500">
            Không làm tròn trung gian · <b>Round Half Up (1 chữ số)</b>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {exportableTBs.map((tb) => (
            <button
              key={tb.id}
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
                pushToast(`Đã xuất file điểm ${tb.ten_tieu_ban} (.xlsx).`, "success");
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              <Download className="h-3.5 w-3.5" />
              Xuất điểm {tb.ten_tieu_ban}
            </button>
          ))}
          <button
            onClick={() => setFilterWarnOnly((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold ${
              filterWarnOnly
                ? "border-amber-300 bg-amber-50 text-amber-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Lệch HĐ (&gt; {dot.snapshot_cai_dat.nguong_canh_bao_lech_hd})
          </button>
          {canEditBatchLevel && (
            <button
              onClick={() => setShowPasteModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Dán từ Excel
            </button>
          )}
        </div>
      </div>

      {/* Grouped Spreadsheet Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/90 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-3 py-3 w-24">MSSV</th>
              <th className="px-3 py-3 w-44">Sinh viên</th>
              <th className="px-2 py-3 w-24">Tiểu ban</th>
              <th className="px-2 py-3 w-28">Trạng thái</th>
              <th className="px-2 py-3 w-24 text-center">GVHD ({dot.trong_so_gvhd}%)</th>
              <th className="px-2 py-3 w-28 text-center">Điểm HĐ</th>
              <th className="px-2 py-3 w-24 text-center">TB Hội đồng</th>
              <th className="px-2 py-3 w-20 text-center">Tổng</th>
              <th className="px-3 py-3 w-28">Kết quả</th>
              <th className="px-2 py-3 w-24 text-right">Rubric</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {displayedNhoms.map((n) => {
              const groupLuots = luots.filter((l) => l.nhom_de_tai_id === n.id);
              if (groupLuots.length === 0) return null;
              const tb = n.tieu_ban_id ? tbMap.get(n.tieu_ban_id) : undefined;
              const firstScore = groupLuots[0];
              const canCopyGroup =
                !locked &&
                groupLuots.length > 1 &&
                (canEditBatchLevel ||
                  state.diem_thanh_vien_hds.some(
                    (d) =>
                      d.luot_id === firstScore.id &&
                      perms.canGradeMemberId(d.thanh_vien_id)
                  ));

              return (
                <React.Fragment key={n.id}>
                  <tr className="bg-slate-50/70">
                    <td colSpan={10} className="px-3 py-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="rounded bg-white border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-800">
                            {n.ma_nhom}
                          </span>
                          <span className="truncate font-medium text-slate-700">
                            {n.ten_de_tai}
                          </span>
                        </div>
                        {canCopyGroup && (
                          <button
                            onClick={() => applyScoreToWholeGroup(n.id, firstScore.id)}
                            className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100 shrink-0"
                          >
                            <Users className="h-3 w-3" />
                            Chấm giống nhau cả nhóm
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {groupLuots.map((l) => {
                    const sv = svMap.get(l.sinh_vien_mssv);
                    const res = computeLuotResult(
                      l,
                      dot,
                      state.diem_thanh_vien_hds,
                      state.cai_dat
                    );
                    const isNormal = l.trang_thai_du_thi === "binh_thuong";
                    return (
                      <tr
                        key={l.id}
                        className={`hover:bg-indigo-50/30 ${
                          res.canh_bao_lech_hd ? "bg-amber-50/40" : ""
                        }`}
                      >
                        <td className="px-3 py-2 border-l-4 border-l-indigo-200 font-mono text-indigo-700 font-medium">
                          <button
                            onClick={() => openStudentTimeline(l.sinh_vien_mssv)}
                            className="hover:underline"
                          >
                            {l.sinh_vien_mssv}
                          </button>
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-800">
                          {sv ? `${sv.ho_dem} ${sv.ten}` : ""}
                          {l.ghi_chu && (
                            <div
                              className="text-[10px] font-normal text-slate-400 truncate max-w-[180px]"
                              title={l.ghi_chu}
                            >
                              {l.ghi_chu}
                            </div>
                          )}
                        </td>
                        <td className="px-2 py-2 text-slate-500">
                          {tb?.ten_tieu_ban || "—"}
                        </td>
                        <td className="px-2 py-2">
                          <select
                            disabled={!canEditBatchLevel}
                            value={l.trang_thai_du_thi}
                            onChange={(e) =>
                              updateLuot(l.id, {
                                trang_thai_du_thi: e.target.value as TrangThaiDuThi,
                              })
                            }
                            className={`rounded border px-1.5 py-1 text-[11px] font-semibold outline-none disabled:opacity-80 ${
                              l.trang_thai_du_thi === "dac_cach"
                                ? "border-violet-200 bg-violet-50 text-violet-700"
                                : l.trang_thai_du_thi === "vang"
                                ? "border-rose-200 bg-rose-50 text-rose-700"
                                : l.trang_thai_du_thi === "hoan_rut"
                                ? "border-slate-300 bg-slate-100 text-slate-600"
                                : "border-slate-200 bg-white text-slate-700"
                            }`}
                          >
                            <option value="binh_thuong">{TRANG_THAI_DU_THI_LABEL.binh_thuong}</option>
                            <option value="vang">{TRANG_THAI_DU_THI_LABEL.vang}</option>
                            <option value="hoan_rut">{TRANG_THAI_DU_THI_LABEL.hoan_rut}</option>
                            <option value="dac_cach">{TRANG_THAI_DU_THI_LABEL.dac_cach}</option>
                          </select>
                        </td>
                        <td className="px-2 py-2 text-center">
                          <input
                            disabled={!canEditBatchLevel || !isNormal}
                            type="number"
                            step="0.1"
                            min="0"
                            max="10"
                            value={l.diem_gvhd ?? ""}
                            onChange={(e) =>
                              updateLuot(l.id, { diem_gvhd: parseScoreInput(e.target.value) })
                            }
                            className="w-16 rounded border border-slate-200 bg-white px-2 py-1 text-center font-mono tabular-nums outline-none focus:border-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
                          />
                        </td>
                        <td className="px-2 py-2 text-center">
                          <input
                            disabled={!canEditBatchLevel || !isNormal || res.so_tv_da_cham > 0}
                            type="number"
                            step="0.1"
                            min="0"
                            max="10"
                            placeholder={res.so_tv_da_cham > 0 ? "Theo TV" : ""}
                            value={res.so_tv_da_cham > 0 ? "" : l.diem_hd_nhap_tay ?? ""}
                            onChange={(e) =>
                              updateLuot(l.id, {
                                diem_hd_nhap_tay: parseScoreInput(e.target.value),
                              })
                            }
                            className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-center text-[11px] font-mono tabular-nums outline-none focus:border-indigo-500 disabled:bg-slate-50 disabled:text-slate-400"
                          />
                        </td>
                        <td className="px-2 py-2 text-center" title={res.cong_thuc_tooltip}>
                          <div className="font-mono tabular-nums text-slate-700 font-medium">
                            {res.diem_hd_exact !== null ? res.diem_hd_exact.toFixed(2) : "—"}
                          </div>
                          {res.so_tv_da_cham > 0 && (
                            <div className="text-[10px] text-slate-400">
                              {res.so_tv_da_cham} TV
                            </div>
                          )}
                        </td>
                        <td className="px-2 py-2 text-center" title={res.cong_thuc_tooltip}>
                          <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                            {formatScore(res.diem_tong, 1)}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-col gap-0.5">
                            <span
                              className={`inline-flex w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                res.ket_qua === "dat"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : res.ket_qua === "khong_dat"
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              {res.ket_qua === "dat"
                                ? "Đạt"
                                : res.ket_qua === "khong_dat"
                                ? "Không đạt"
                                : "Chưa có"}
                            </span>
                            {res.canh_bao_lech_hd && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-700">
                                <AlertTriangle className="h-3 w-3" /> Δ={res.chenh_lech_hd}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-2 py-2 text-right">
                          {isNormal && (
                            <button
                              onClick={() => openRubricDrawer(l)}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                            >
                              <SlidersHorizontal className="h-3 w-3" />
                              Rubric
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Rubric Grading Slide-over Drawer */}
      {activeRubricLuot && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
          onClick={() => setActiveRubricLuot(null)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Chấm theo Rubric & Thành viên HĐ
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeRubricLuot.sinh_vien_mssv} —{" "}
                  {svMap.get(activeRubricLuot.sinh_vien_mssv)?.ho_dem}{" "}
                  {svMap.get(activeRubricLuot.sinh_vien_mssv)?.ten}
                </p>
              </div>
              <button
                onClick={() => setActiveRubricLuot(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div>
                <div className="font-semibold text-slate-700 mb-1.5">
                  Chọn thành viên hội đồng (chỉ sửa được người bạn có quyền):
                </div>
                <select
                  value={rubricTargetMember}
                  onChange={(e) => {
                    const id = e.target.value;
                    setRubricTargetMember(id);
                    loadRubricForMember(activeRubricLuot.id, id);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                >
                  {state.thanh_vien_hds
                    .filter((m) => m.tieu_ban_id === activeRubricLuot.tieu_ban_id)
                    .map((m) => {
                      const canG = perms.canGradeMemberId(m.id);
                      return (
                        <option key={m.id} value={m.id}>
                          {m.snapshot_hoc_vi ? `${m.snapshot_hoc_vi}. ` : ""}
                          {m.snapshot_ho_ten} ({VAI_TRO_HD_LABEL[m.vai_tro]})
                          {!canG ? " — [Chỉ xem]" : ""}
                        </option>
                      );
                    })}
                </select>
                {rubricTargetMember && !perms.canGradeMemberId(rubricTargetMember) && (
                  <p className="mt-1 text-amber-700 font-medium">
                    Bạn không có quyền sửa điểm của thành viên hội đồng khác (chế độ chỉ xem).
                  </p>
                )}
              </div>

              {rubric && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {rubric.ten_rubric}
                    </span>
                    {existingActiveScore && (
                      <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Đã nạp điểm đã lưu ({existingActiveScore.diem.toFixed(2)})
                      </span>
                    )}
                  </div>
                  {rubric.tieu_chi.map((c) => {
                    const disabled =
                      locked || !rubricTargetMember || !perms.canGradeMemberId(rubricTargetMember);
                    return (
                      <div key={c.id} className="rounded-xl border border-slate-200 p-3 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 mr-1.5">
                              {c.ma_clo}
                            </span>
                            <span className="font-semibold text-slate-800">{c.ten_tieu_chi}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0">{c.trong_so}%</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <input
                            disabled={disabled}
                            type="range"
                            min="0"
                            max="10"
                            step="0.5"
                            value={rubricScores[c.id] ?? 0}
                            onChange={(e) =>
                              setRubricScores((prev) => ({
                                ...prev,
                                [c.id]: Number(e.target.value),
                              }))
                            }
                            className="flex-1 accent-indigo-600 disabled:opacity-40"
                          />
                          <span className="w-10 text-right font-mono text-sm font-bold tabular-nums text-indigo-700">
                            {(rubricScores[c.id] ?? 0).toFixed(1)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="rounded-xl bg-indigo-50 border border-indigo-100 p-3 flex items-center justify-between">
                <span className="font-medium text-indigo-900">Điểm tổng hợp Rubric</span>
                <span className="font-mono text-xl font-bold text-indigo-700 tabular-nums">
                  {rubricWeightedAvg().toFixed(2)}
                </span>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <div className="font-semibold text-slate-700 mb-1.5">
                  Điểm các thành viên đã nộp:
                </div>
                {state.diem_thanh_vien_hds
                  .filter((d) => d.luot_id === activeRubricLuot.id)
                  .map((d) => {
                    const mem = state.thanh_vien_hds.find((m) => m.id === d.thanh_vien_id);
                    return (
                      <div
                        key={d.id}
                        className="flex items-center justify-between py-1 border-b border-slate-50"
                      >
                        <span className="text-slate-600">
                          {mem?.snapshot_ho_ten} ({d.nguon_nhap})
                        </span>
                        <span className="font-mono font-bold tabular-nums">
                          {d.diem.toFixed(1)}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              {existingActiveScore &&
              !locked &&
              perms.canGradeMemberId(rubricTargetMember) ? (
                <button
                  onClick={() => {
                    removeMemberScore(activeRubricLuot.id, rubricTargetMember);
                    pushToast("Đã xóa điểm thành viên HĐ này.", "info");
                    setActiveRubricLuot(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa điểm
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveRubricLuot(null)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Đóng
                </button>
                <button
                  disabled={
                    locked || !rubricTargetMember || !perms.canGradeMemberId(rubricTargetMember)
                  }
                  onClick={() => {
                    const score = rubricWeightedAvg();
                    setMemberScore(
                      activeRubricLuot.id,
                      rubricTargetMember,
                      score,
                      "rubric_web",
                      rubricScores
                    );
                    pushToast(`Đã lưu điểm Rubric ${score.toFixed(2)} cho SV.`, "success");
                    setActiveRubricLuot(null);
                  }}
                  className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  Lưu điểm thành viên HĐ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Paste Excel Scores Modal */}
      {showPasteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h3 className="text-base font-semibold text-slate-900">Dán điểm nhanh từ Excel</h3>
            <p className="text-slate-500">
              Dán mỗi dòng theo định dạng: <code>MSSV [Tab] Điểm_GVHD [Tab] Điểm_HĐ</code>
            </p>
            <textarea
              rows={7}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={"235101\t8.5\t8.0\n235102\t8.0\t8.2"}
              className="w-full rounded-lg border border-slate-200 p-3 font-mono text-xs outline-none focus:border-indigo-500"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowPasteModal(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold"
              >
                Hủy
              </button>
              <button
                onClick={handleBulkPaste}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 font-semibold text-white"
              >
                Áp dụng điểm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
