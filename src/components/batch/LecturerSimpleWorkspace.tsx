"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Download,
  ExternalLink,
  FolderOpen,
  Lock,
  MessageSquare,
  Radio,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { BatchPermissionResult } from "@/lib/permissions";
import { exportSubcommitteeScoreboardXlsx } from "@/lib/excelIO";
import { computeLuotResult, formatScore, roundHalfUp } from "@/lib/scoring";
import {
  DotBaoCao,
  LuotBaoCao,
  TRANG_THAI_DU_THI_LABEL,
  ThanhVienHoiDong,
  VAI_TRO_HD_LABEL,
  formatGVName,
  normalizeVietnamese,
} from "@/types";

export function LecturerSimpleWorkspace({
  dot,
  perms,
  scopeToMySubcommitteesOnly = false,
}: {
  dot: DotBaoCao;
  perms: BatchPermissionResult;
  scopeToMySubcommitteesOnly?: boolean;
}) {
  const {
    state,
    currentUser,
    upsertPreDefenseNote,
    setMemberScore,
    removeMemberScore,
    applyScoreToWholeGroup,
    pushToast,
  } = useAppStore();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "ungraded" | "graded">("all");
  const [expandedColleagues, setExpandedColleagues] = useState<Record<string, boolean>>({});
  const [rubricTarget, setRubricTarget] = useState<{
    luot: LuotBaoCao;
    member: ThanhVienHoiDong;
    values: Record<string, number>;
    nhanXet: string;
    hasExisting: boolean;
    existingScore: number | null;
  } | null>(null);

  const isLocked = dot.trang_thai === "da_khoa";
  const gvId = currentUser.mode === "lecturer" ? currentUser.giang_vien_id : null;

  const targetTBIds = useMemo<Set<string> | "all">(() => {
    if (scopeToMySubcommitteesOnly) {
      return new Set(perms.myCouncilEntries.map((m) => m.tieu_ban_id));
    }
    return perms.visibleTieuBanIds;
  }, [scopeToMySubcommitteesOnly, perms.myCouncilEntries, perms.visibleTieuBanIds]);

  const tieuBans = useMemo(
    () =>
      state.tieu_bans
        .filter((t) => t.dot_id === dot.id && (targetTBIds === "all" || targetTBIds.has(t.id)))
        .sort((a, b) => a.thu_tu - b.thu_tu),
    [state.tieu_bans, dot.id, targetTBIds]
  );

  const nhoms = useMemo(
    () =>
      state.nhom_de_tais.filter(
        (n) =>
          n.dot_id === dot.id &&
          (targetTBIds === "all" || Boolean(n.tieu_ban_id && targetTBIds.has(n.tieu_ban_id)))
      ),
    [state.nhom_de_tais, dot.id, targetTBIds]
  );

  const luots = useMemo(
    () => state.luot_bao_caos.filter((l) => l.dot_id === dot.id),
    [state.luot_bao_caos, dot.id]
  );

  const svMap = useMemo(
    () => new Map(state.sinh_viens.map((s) => [s.mssv, s])),
    [state.sinh_viens]
  );
  const gvMap = useMemo(
    () => new Map(state.giang_viens.map((g) => [g.id, g])),
    [state.giang_viens]
  );
  const tbMap = useMemo(() => new Map(tieuBans.map((t) => [t.id, t])), [tieuBans]);

  const rubric =
    state.rubrics.find((r) => r.id === dot.rubric_hd_id) ||
    state.rubrics.find((r) => r.hoc_phan === dot.hoc_phan && r.ap_dung_cho === "hoi_dong");

  const getMySeatForTB = (tbId?: string) => {
    if (!tbId || !gvId) return undefined;
    return state.thanh_vien_hds.find(
      (m) => m.tieu_ban_id === tbId && m.giang_vien_id === gvId
    );
  };

  const getMemberScore = (luotId: string, memberId: string) =>
    state.diem_thanh_vien_hds.find(
      (d) => d.luot_id === luotId && d.thanh_vien_id === memberId
    );

  // Personal grading progress across visible subcommittees
  const progress = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const n of nhoms) {
      const seat = n.tieu_ban_id ? getMySeatForTB(n.tieu_ban_id) : undefined;
      if (!seat) continue;
      const groupLuots = luots.filter(
        (l) => l.nhom_de_tai_id === n.id && l.trang_thai_du_thi === "binh_thuong"
      );
      for (const l of groupLuots) {
        total++;
        if (getMemberScore(l.id, seat.id)) done++;
      }
    }
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nhoms, luots, state.diem_thanh_vien_hds, state.thanh_vien_hds, gvId]);

  const exportableTBs = tieuBans.filter((tb) => perms.canExportSubcommitteeScores(tb.id));

  const filteredNhoms = useMemo(() => {
    const q = normalizeVietnamese(query);
    return nhoms.filter((n) => {
      const groupLuots = luots.filter((l) => l.nhom_de_tai_id === n.id);
      if (q) {
        const hitGroup =
          normalizeVietnamese(n.ma_nhom).includes(q) ||
          normalizeVietnamese(n.ten_de_tai).includes(q);
        const hitSV = groupLuots.some((l) => {
          const sv = svMap.get(l.sinh_vien_mssv);
          return (
            l.sinh_vien_mssv.includes(q) ||
            (sv && normalizeVietnamese(`${sv.ho_dem} ${sv.ten}`).includes(q))
          );
        });
        if (!hitGroup && !hitSV) return false;
      }

      if (statusFilter !== "all") {
        const seat = n.tieu_ban_id ? getMySeatForTB(n.tieu_ban_id) : undefined;
        const normalLuots = groupLuots.filter((l) => l.trang_thai_du_thi === "binh_thuong");
        if (!seat || normalLuots.length === 0) return false;
        const allGraded = normalLuots.every((l) => Boolean(getMemberScore(l.id, seat.id)));
        if (statusFilter === "graded" && !allGraded) return false;
        if (statusFilter === "ungraded" && allGraded) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nhoms, luots, query, statusFilter, state.diem_thanh_vien_hds, state.thanh_vien_hds, svMap, gvId]);

  const openRubricFor = (luot: LuotBaoCao, member: ThanhVienHoiDong) => {
    if (!rubric) return;
    const existing = getMemberScore(luot.id, member.id);
    const values: Record<string, number> = {};
    for (const c of rubric.tieu_chi) {
      if (existing?.chi_tiet_rubric && existing.chi_tiet_rubric[c.id] !== undefined) {
        values[c.id] = existing.chi_tiet_rubric[c.id];
      } else if (existing) {
        values[c.id] = existing.diem;
      } else {
        values[c.id] = 7.5;
      }
    }
    setRubricTarget({
      luot,
      member,
      values,
      nhanXet: existing?.nhan_xet || "",
      hasExisting: Boolean(existing),
      existingScore: existing ? existing.diem : null,
    });
  };

  const rubricPreviewScore = useMemo(() => {
    if (!rubricTarget || !rubric) return 0;
    const sumW = rubric.tieu_chi.reduce((a, c) => a + c.trong_so, 0) || 100;
    return roundHalfUp(
      rubric.tieu_chi.reduce(
        (a, c) => a + (rubricTarget.values[c.id] ?? 0) * c.trong_so,
        0
      ) / sumW,
      2
    );
  }, [rubricTarget, rubric]);

  const handleSaveRubric = () => {
    if (!rubricTarget || !rubric) return;
    setMemberScore(
      rubricTarget.luot.id,
      rubricTarget.member.id,
      rubricPreviewScore,
      "rubric_web",
      rubricTarget.values,
      rubricTarget.nhanXet
    );
    setRubricTarget(null);
  };

  const handleScoreChange = (luotId: string, memberId: string, raw: string) => {
    const trimmed = raw.trim().replace(",", ".");
    if (trimmed === "") {
      removeMemberScore(luotId, memberId);
      return;
    }
    const v = Number(trimmed);
    if (!Number.isNaN(v) && v >= 0 && v <= 10) {
      setMemberScore(luotId, memberId, v, "thu_ky");
    }
  };

  const formatDateShort = (iso?: string) => {
    if (!iso) return "";
    const parts = iso.split("-");
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
  };

  return (
    <div className="space-y-4">
      {/* Compact 3-Step Visual Guide */}
      <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-indigo-950">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
              1
            </span>
            Mở tài liệu Drive
          </span>
          <span className="text-indigo-300 hidden sm:inline">→</span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
              2
            </span>
            Nhập điểm hoặc Chấm Rubric
          </span>
          <span className="text-indigo-300 hidden sm:inline">→</span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
              3
            </span>
            Xuất bảng điểm
          </span>
        </div>
      </div>

      {/* Progress & Primary Action Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {tieuBans.map((tb) => (
                <span
                  key={tb.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                >
                  <b className="text-slate-900">{tb.ten_tieu_ban}</b>
                  {tb.phong && <span>· {tb.phong}</span>}
                  {tb.ngay_bao_ve && <span>· {formatDateShort(tb.ngay_bao_ve)}</span>}
                </span>
              ))}
            </div>

            <div className="max-w-md space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">Tiến độ chấm của bạn</span>
                <span className="font-bold text-indigo-700 tabular-nums">
                  {progress.done} / {progress.total} sinh viên ({progress.pct}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    progress.total > 0 && progress.done === progress.total
                      ? "bg-emerald-500"
                      : "bg-indigo-600"
                  }`}
                  style={{ width: `${progress.pct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {exportableTBs.length > 0 ? (
              exportableTBs.map((tb) => (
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
                    pushToast(`Đã tải Bảng điểm ${tb.ten_tieu_ban} (.xlsx).`, "success");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 transition-colors"
                >
                  <Download className="h-4 w-4" />
                  Xuất điểm {tb.ten_tieu_ban} (.xlsx)
                </button>
              ))
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-500">
                <Lock className="h-3.5 w-3.5 text-slate-400" />
                Chưa bật quyền xuất Excel
              </span>
            )}

            <Link
              href={`/batch/live?id=${dot.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Radio className="h-4 w-4 text-rose-500" />
              Phòng bảo vệ
            </Link>
          </div>
        </div>
      </div>

      {/* Search & Status Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm MSSV, họ tên, tên đề tài..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 text-xs w-fit">
          {(
            [
              { key: "all", label: `Tất cả (${nhoms.length})` },
              { key: "ungraded", label: "Chưa chấm" },
              { key: "graded", label: "Đã chấm" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                statusFilter === tab.key
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Group Cards */}
      {filteredNhoms.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          Không tìm thấy nhóm hoặc sinh viên phù hợp bộ lọc hiện tại.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredNhoms.map((n, idx) => {
            const tb = n.tieu_ban_id ? tbMap.get(n.tieu_ban_id) : undefined;
            const gv = n.gvhd_id ? gvMap.get(n.gvhd_id) : undefined;
            const groupLuots = luots.filter((l) => l.nhom_de_tai_id === n.id);
            const tbMembers = tb
              ? state.thanh_vien_hds
                  .filter((m) => m.tieu_ban_id === tb.id)
                  .sort((a, b) => a.thu_tu - b.thu_tu)
              : [];
            const mySeat = getMySeatForTB(n.tieu_ban_id);
            const otherGradableMembers = tbMembers.filter(
              (m) => m.id !== mySeat?.id && perms.canGradeMemberId(m.id)
            );
            const canGradeMySeat = Boolean(
              mySeat && !isLocked && perms.canGradeMemberId(mySeat.id)
            );
            const myNote = gvId
              ? state.nhom_doc_truoc_tvs.find(
                  (x) => x.nhom_de_tai_id === n.id && x.giang_vien_id === gvId
                )
              : undefined;
            const colleagueNotes = state.nhom_doc_truoc_tvs.filter(
              (x) =>
                x.nhom_de_tai_id === n.id &&
                x.giang_vien_id !== gvId &&
                (x.ghi_chu.trim().length > 0 || x.da_doc)
            );
            const canEditNote = Boolean(
              !isLocked && gvId && perms.canEditSubcommitteeNotes(n.tieu_ban_id || "")
            );
            const firstLuot = groupLuots[0];
            const firstHasScore = Boolean(
              firstLuot &&
                ((mySeat && getMemberScore(firstLuot.id, mySeat.id)) ||
                  otherGradableMembers.some((m) => Boolean(getMemberScore(firstLuot.id, m.id))))
            );

            return (
              <div
                key={n.id}
                className={`rounded-xl border bg-white overflow-hidden transition-colors ${
                  myNote?.da_doc ? "border-emerald-200" : "border-slate-200"
                }`}
              >
                {/* Card Header */}
                <div className="border-b border-slate-100 bg-slate-50/60 p-4 flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                        {n.ma_nhom}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                        <Users className="h-3 w-3" />
                        {groupLuots.length > 1 ? `Nhóm ${groupLuots.length} SV` : "Cá nhân"}
                      </span>
                      {tb && (
                        <span className="rounded bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {tb.ten_tieu_ban}
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400">#{idx + 1}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                      {n.ten_de_tai}
                    </h3>
                    <div className="text-xs text-slate-600">
                      GVHD: <b className="text-slate-800">{formatGVName(gv)}</b>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {n.link_drive_thu_muc ? (
                      <a
                        href={n.link_drive_thu_muc}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-sky-700 transition-colors"
                      >
                        <FolderOpen className="h-4 w-4" />
                        Mở tài liệu Drive
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Chưa có link Drive
                      </span>
                    )}

                    {gvId && (
                      <button
                        disabled={!canEditNote}
                        onClick={() =>
                          upsertPreDefenseNote(n.id, gvId, { da_doc: !myNote?.da_doc })
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                          myNote?.da_doc
                            ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {myNote?.da_doc ? "Đã đọc" : "Đánh dấu đã đọc"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Student Grading Rows */}
                <div className="p-4 space-y-3">
                  {groupLuots.length > 1 && !isLocked && firstHasScore && firstLuot && (
                    <div className="flex justify-end">
                      <button
                        onClick={() => applyScoreToWholeGroup(n.id, firstLuot.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                      >
                        <Users className="h-3.5 w-3.5" />
                        Chấm giống nhau cả nhóm
                      </button>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {groupLuots.map((l) => {
                      const sv = svMap.get(l.sinh_vien_mssv);
                      const isNormal = l.trang_thai_du_thi === "binh_thuong";
                      const myScoreObj = mySeat ? getMemberScore(l.id, mySeat.id) : undefined;
                      const res = computeLuotResult(
                        l,
                        dot,
                        state.diem_thanh_vien_hds,
                        state.cai_dat
                      );
                      const otherGradedCount = otherGradableMembers.filter((m) =>
                        Boolean(getMemberScore(l.id, m.id))
                      ).length;
                      const isExpanded = Boolean(expandedColleagues[l.id]);

                      return (
                        <div
                          key={l.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/40 p-3 space-y-2.5"
                        >
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                            {/* Student Info */}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-slate-900">
                                  {sv ? `${sv.ho_dem} ${sv.ten}` : l.sinh_vien_mssv}
                                </span>
                                <span className="rounded bg-white border border-slate-200 px-1.5 py-0.5 font-mono text-[11px] font-medium text-indigo-700">
                                  {l.sinh_vien_mssv}
                                </span>
                                {!isNormal && (
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                      l.trang_thai_du_thi === "dac_cach"
                                        ? "bg-violet-100 text-violet-700"
                                        : l.trang_thai_du_thi === "vang"
                                        ? "bg-rose-100 text-rose-700"
                                        : "bg-slate-200 text-slate-700"
                                    }`}
                                  >
                                    {TRANG_THAI_DU_THI_LABEL[l.trang_thai_du_thi]}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Primary Controls */}
                            <div className="flex flex-wrap items-center gap-2.5">
                              {mySeat && isNormal && (
                                <div className="flex items-center gap-2">
                                  <label
                                    htmlFor={`score-${l.id}`}
                                    className="text-xs font-medium text-slate-600 whitespace-nowrap"
                                  >
                                    Điểm của bạn:
                                  </label>
                                  <input
                                    id={`score-${l.id}`}
                                    type="number"
                                    min="0"
                                    max="10"
                                    step="0.1"
                                    disabled={!canGradeMySeat}
                                    placeholder="0–10"
                                    value={myScoreObj?.diem ?? ""}
                                    onChange={(e) =>
                                      handleScoreChange(l.id, mySeat.id, e.target.value)
                                    }
                                    className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-center font-mono text-sm font-bold text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100 disabled:text-slate-400"
                                  />
                                </div>
                              )}

                              {mySeat && isNormal && rubric && (
                                <button
                                  disabled={!canGradeMySeat}
                                  onClick={() => openRubricFor(l, mySeat)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  <ClipboardCheck className="h-3.5 w-3.5" />
                                  Chấm Rubric
                                </button>
                              )}

                              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs tabular-nums">
                                <span className="text-slate-500">
                                  TB HĐ:{" "}
                                  <b className="font-mono text-slate-900">
                                    {formatScore(res.diem_hd_exact, 2)}
                                  </b>
                                </span>
                                {res.canh_bao_lech_hd && (
                                  <span
                                    title="Điểm giữa các thành viên chênh lệch lớn"
                                    className="text-amber-600"
                                  >
                                    <AlertTriangle className="h-3.5 w-3.5" />
                                  </span>
                                )}
                                {res.diem_tong !== null && (
                                  <span className="border-l border-slate-200 pl-2 text-slate-500">
                                    Tổng:{" "}
                                    <b className="font-mono text-indigo-700">
                                      {formatScore(res.diem_tong, 1)}
                                    </b>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Progressive Disclosure for Thư ký / Trưởng HĐ */}
                          {isNormal && otherGradableMembers.length > 0 && (
                            <div className="pt-1 border-t border-slate-200/70">
                              <button
                                onClick={() =>
                                  setExpandedColleagues((prev) => ({
                                    ...prev,
                                    [l.id]: !prev[l.id],
                                  }))
                                }
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-indigo-700"
                              >
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                                Nhập hộ TV khác ({otherGradedCount}/{otherGradableMembers.length})
                              </button>

                              {isExpanded && (
                                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {otherGradableMembers.map((m) => {
                                    const mScore = getMemberScore(l.id, m.id);
                                    return (
                                      <div
                                        key={m.id}
                                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                                      >
                                        <div className="min-w-0">
                                          <div className="truncate font-semibold text-slate-800">
                                            {m.snapshot_ho_ten}
                                          </div>
                                          <div className="text-[10px] text-slate-500">
                                            {VAI_TRO_HD_LABEL[m.vai_tro]}
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                          <input
                                            type="number"
                                            min="0"
                                            max="10"
                                            step="0.1"
                                            disabled={isLocked}
                                            placeholder="—"
                                            value={mScore?.diem ?? ""}
                                            onChange={(e) =>
                                              handleScoreChange(l.id, m.id, e.target.value)
                                            }
                                            className="w-16 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-center font-mono text-xs font-semibold outline-none focus:border-indigo-500 focus:bg-white disabled:opacity-60"
                                          />
                                          {rubric && (
                                            <button
                                              disabled={isLocked}
                                              onClick={() => openRubricFor(l, m)}
                                              className="rounded border border-indigo-200 bg-indigo-50 px-2 py-1 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                                            >
                                              Rubric
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Pre-defense Personal Note */}
                  {gvId && (
                    <div className="pt-1 space-y-2">
                      <textarea
                        rows={2}
                        disabled={!canEditNote}
                        value={myNote?.ghi_chu || ""}
                        onChange={(e) =>
                          upsertPreDefenseNote(n.id, gvId, { ghi_chu: e.target.value })
                        }
                        placeholder="Ghi chú / Câu hỏi phản biện của riêng bạn..."
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:bg-white disabled:opacity-60"
                      />
                    </div>
                  )}

                  {colleagueNotes.length > 0 && (
                    <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] space-y-1">
                      <div className="flex items-center gap-1 font-semibold text-slate-600">
                        <MessageSquare className="h-3 w-3" />
                        Ghi chú của thành viên khác ({colleagueNotes.length}):
                      </div>
                      {colleagueNotes.map((note) => (
                        <div key={note.id} className="flex items-start justify-between gap-2 text-slate-700">
                          <div>
                            <b className="text-slate-900">
                              {formatGVName(gvMap.get(note.giang_vien_id))}:
                            </b>{" "}
                            {note.ghi_chu || (
                              <span className="italic text-slate-400">Đã đánh dấu đọc</span>
                            )}
                          </div>
                          {note.da_doc && (
                            <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Đã đọc
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Built-in Rubric Grading Drawer */}
      {rubricTarget && rubric && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          onClick={() => setRubricTarget(null)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  {rubric.ten_rubric}
                </h3>
                <div className="text-xs text-slate-500 mt-0.5">
                  SV:{" "}
                  <b className="text-slate-800">
                    {svMap.get(rubricTarget.luot.sinh_vien_mssv)
                      ? `${svMap.get(rubricTarget.luot.sinh_vien_mssv)!.ho_dem} ${
                          svMap.get(rubricTarget.luot.sinh_vien_mssv)!.ten
                        }`
                      : rubricTarget.luot.sinh_vien_mssv}
                  </b>{" "}
                  ({rubricTarget.luot.sinh_vien_mssv})
                </div>
                <div className="text-[11px] text-slate-500">
                  Người chấm: <b>{rubricTarget.member.snapshot_ho_ten}</b>
                  {rubricTarget.hasExisting && rubricTarget.existingScore !== null && (
                    <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700 border border-emerald-200">
                      Đã nạp điểm lưu ({rubricTarget.existingScore.toFixed(2)})
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={() => setRubricTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Đóng bảng Rubric"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {rubric.tieu_chi.map((c) => (
                <div key={c.id} className="space-y-1.5 rounded-xl border border-slate-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      <span className="mr-1.5 rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] text-indigo-700">
                        {c.ma_clo}
                      </span>
                      {c.ten_tieu_chi}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-500">
                      {c.trong_so}%
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">{c.mo_ta}</p>
                  <div className="flex items-center gap-3 pt-1">
                    <input
                      type="range"
                      min="0"
                      max="10"
                      step="0.5"
                      value={rubricTarget.values[c.id] ?? 0}
                      onChange={(e) =>
                        setRubricTarget({
                          ...rubricTarget,
                          values: { ...rubricTarget.values, [c.id]: Number(e.target.value) },
                        })
                      }
                      className="flex-1 accent-indigo-600"
                    />
                    <input
                      type="number"
                      min="0"
                      max="10"
                      step="0.5"
                      value={rubricTarget.values[c.id] ?? 0}
                      onChange={(e) => {
                        const v = Math.max(0, Math.min(10, Number(e.target.value)));
                        setRubricTarget({
                          ...rubricTarget,
                          values: {
                            ...rubricTarget.values,
                            [c.id]: Number.isNaN(v) ? 0 : v,
                          },
                        });
                      }}
                      className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-center font-mono font-bold"
                    />
                  </div>
                </div>
              ))}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nhận xét tổng quát (tùy chọn)
                </label>
                <textarea
                  rows={3}
                  value={rubricTarget.nhanXet}
                  onChange={(e) => setRubricTarget({ ...rubricTarget, nhanXet: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 p-2.5 text-xs outline-none focus:border-indigo-500"
                  placeholder="Góp ý cho sinh viên..."
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
              <div className="text-xs text-slate-600">
                Tổng điểm:{" "}
                <b className="font-mono text-lg text-indigo-700 tabular-nums">
                  {rubricPreviewScore.toFixed(2)}
                </b>
              </div>
              <div className="flex items-center gap-2">
                {rubricTarget.hasExisting && !isLocked && (
                  <button
                    onClick={() => {
                      removeMemberScore(rubricTarget.luot.id, rubricTarget.member.id);
                      setRubricTarget(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa điểm
                  </button>
                )}
                <button
                  onClick={() => setRubricTarget(null)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  disabled={isLocked}
                  onClick={handleSaveRubric}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  Lưu điểm Rubric
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
