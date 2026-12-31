"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FolderOpen,
  Lock,
  MessageSquare,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { resolveBatchPermissions } from "@/lib/permissions";
import { exportSubcommitteeScoreboardXlsx } from "@/lib/excelIO";
import { roundHalfUp } from "@/lib/scoring";
import { LuotBaoCao, ThanhVienHoiDong, VAI_TRO_HD_LABEL, formatGVName } from "@/types";

function PreDefenseReviewInner() {
  const searchParams = useSearchParams();
  const batchId = searchParams.get("id") || "";
  const {
    state,
    currentUser,
    upsertPreDefenseNote,
    setMemberScore,
    openStudentTimeline,
    pushToast,
  } = useAppStore();
  const [tbFilter, setTbFilter] = useState<string>("all");
  const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">("all");
  const [rubricTarget, setRubricTarget] = useState<{
    luot: LuotBaoCao;
    member: ThanhVienHoiDong;
    values: Record<string, number>;
    nhanXet: string;
  } | null>(null);

  const dot = state.dot_bao_caos.find((d) => d.id === batchId);
  const perms = useMemo(
    () =>
      resolveBatchPermissions(
        currentUser,
        dot,
        state.tieu_bans,
        state.thanh_vien_hds,
        state.cai_dat
      ),
    [currentUser, dot, state.tieu_bans, state.thanh_vien_hds, state.cai_dat]
  );

  if (!dot) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Không tìm thấy đợt báo cáo.
      </div>
    );
  }

  if (!perms.hasAnyBatchAccess) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-amber-200 bg-amber-50 p-8 text-center space-y-3">
        <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
        <h1 className="text-base font-bold text-slate-900">Không có quyền xem hồ sơ đợt này</h1>
        <p className="text-xs text-slate-600">
          Bạn cần là Admin, Trưởng Hội đồng hoặc thành viên tiểu ban của <b>{dot.ten_dot}</b>.
        </p>
        <Link href="/batches" className="text-xs font-semibold text-indigo-600 hover:underline">
          ← Quay lại danh sách đợt
        </Link>
      </div>
    );
  }

  const isLocked = dot.trang_thai === "da_khoa";
  const allTieuBans = state.tieu_bans
    .filter((t) => t.dot_id === dot.id)
    .sort((a, b) => a.thu_tu - b.thu_tu);
  const visibleTieuBans =
    perms.visibleTieuBanIds === "all"
      ? allTieuBans
      : allTieuBans.filter((t) => (perms.visibleTieuBanIds as Set<string>).has(t.id));

  const visibleNhoms = state.nhom_de_tais.filter((n) => {
    if (n.dot_id !== dot.id) return false;
    if (perms.visibleTieuBanIds === "all") return true;
    return Boolean(n.tieu_ban_id && perms.visibleTieuBanIds.has(n.tieu_ban_id));
  });

  const luots = state.luot_bao_caos.filter((l) => l.dot_id === dot.id);
  const svMap = new Map(state.sinh_viens.map((s) => [s.mssv, s]));
  const gvMap = new Map(state.giang_viens.map((g) => [g.id, g]));
  const tbMap = new Map(allTieuBans.map((t) => [t.id, t]));
  const rubric =
    state.rubrics.find((r) => r.id === dot.rubric_hd_id) ||
    state.rubrics.find((r) => r.hoc_phan === dot.hoc_phan && r.ap_dung_cho === "hoi_dong");

  const getMyNote = (nhomId: string) => {
    if (currentUser.mode !== "lecturer") return undefined;
    return state.nhom_doc_truoc_tvs.find(
      (x) => x.nhom_de_tai_id === nhomId && x.giang_vien_id === currentUser.giang_vien_id
    );
  };

  const getAllNotesForGroup = (nhomId: string) =>
    state.nhom_doc_truoc_tvs.filter((x) => x.nhom_de_tai_id === nhomId);

  const isGroupReadForCurrentUser = (nhomId: string) => {
    if (currentUser.mode === "lecturer") {
      return Boolean(getMyNote(nhomId)?.da_doc);
    }
    return getAllNotesForGroup(nhomId).some((x) => x.da_doc);
  };

  const filtered = visibleNhoms.filter((n) => {
    if (tbFilter !== "all") {
      if (tbFilter === "unassigned" && n.tieu_ban_id) return false;
      if (tbFilter !== "unassigned" && n.tieu_ban_id !== tbFilter) return false;
    }
    const read = isGroupReadForCurrentUser(n.id);
    if (readFilter === "unread" && read) return false;
    if (readFilter === "read" && !read) return false;
    return true;
  });

  const driveReadyCount = visibleNhoms.filter((n) => Boolean(n.link_drive_thu_muc?.trim())).length;
  const readCount = visibleNhoms.filter((n) => isGroupReadForCurrentUser(n.id)).length;

  const openRubricFor = (luot: LuotBaoCao, member: ThanhVienHoiDong) => {
    if (!rubric) return;
    const existing = state.diem_thanh_vien_hds.find(
      (d) => d.luot_id === luot.id && d.thanh_vien_id === member.id
    );
    const values: Record<string, number> = {};
    for (const c of rubric.tieu_chi) {
      values[c.id] = existing?.chi_tiet_rubric?.[c.id] ?? existing?.diem ?? 7.5;
    }
    setRubricTarget({
      luot,
      member,
      values,
      nhanXet: existing?.nhan_xet || "",
    });
  };

  const saveRubric = () => {
    if (!rubricTarget || !rubric) return;
    const sumW = rubric.tieu_chi.reduce((a, c) => a + c.trong_so, 0) || 100;
    const total = roundHalfUp(
      rubric.tieu_chi.reduce((a, c) => a + (rubricTarget.values[c.id] ?? 0) * c.trong_so, 0) / sumW,
      2
    );
    setMemberScore(
      rubricTarget.luot.id,
      rubricTarget.member.id,
      total,
      "rubric_web",
      rubricTarget.values,
      rubricTarget.nhanXet
    );
    setRubricTarget(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href={`/batch?id=${dot.id}`} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 mb-1">
            <ArrowLeft className="h-3.5 w-3.5" /> Quay lại {dot.ten_dot}
          </Link>
          <h1 className="text-xl font-bold text-slate-900">
            Hồ sơ Đọc trước cho Hội đồng (Google Drive)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Mỗi thành viên HĐ có trạng thái <b>Đã đọc</b> và <b>Ghi chú phản biện riêng</b> (không ghi đè nhau), tự đồng bộ sang Defense Live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 font-semibold text-sky-700 tabular-nums">
            Có Drive: {driveReadyCount}/{visibleNhoms.length}
          </span>
          <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-700 tabular-nums">
            {currentUser.mode === "lecturer" ? "Bạn đã đọc" : "Đã có TV đọc"}: {readCount}/{visibleNhoms.length}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
        <select
          value={tbFilter}
          onChange={(e) => setTbFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700"
        >
          <option value="all">
            {perms.visibleTieuBanIds === "all" ? "Tất cả tiểu ban" : "Tiểu ban của tôi"}
          </option>
          {visibleTieuBans.map((tb) => (
            <option key={tb.id} value={tb.id}>
              {tb.ten_tieu_ban} ({tb.phong || "—"})
            </option>
          ))}
          {perms.visibleTieuBanIds === "all" && <option value="unassigned">Chưa gán tiểu ban</option>}
        </select>

        <select
          value={readFilter}
          onChange={(e) => setReadFilter(e.target.value as "all" | "unread" | "read")}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700"
        >
          <option value="all">Tất cả trạng thái đọc</option>
          <option value="unread">Chưa đọc</option>
          <option value="read">Đã đọc</option>
        </select>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {visibleTieuBans.map((tb) => {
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
                  pushToast(`Đã xuất bảng điểm ${tb.ten_tieu_ban} (.xlsx).`, "success");
                }}
                title={allowed ? `Xuất bảng điểm ${tb.ten_tieu_ban}` : "Vai trò của bạn chưa được cấp quyền xuất file điểm"}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-semibold ${
                  allowed
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    : "border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
                }`}
              >
                {allowed ? <Download className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                Xuất điểm {tb.ten_tieu_ban.replace("Tiểu ban ", "TB")}
              </button>
            );
          })}

          {dot.link_drive_dot && (
            <a
              href={dot.link_drive_dot}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 font-semibold text-white hover:bg-sky-700"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Drive đợt
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      {currentUser.mode === "admin" && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] text-slate-600">
          Chế độ <b>Admin hệ thống</b>: Bạn đang xem tổng hợp trạng thái đọc và ghi chú riêng của tất cả thành viên (chỉ đọc). Hãy chuyển sang tài khoản một giảng viên ở sidebar để đánh dấu đã đọc hoặc ghi chú cá nhân.
        </div>
      )}

      <div className="space-y-3">
        {filtered.map((n, idx) => {
          const tb = n.tieu_ban_id ? tbMap.get(n.tieu_ban_id) : undefined;
          const gv = n.gvhd_id ? gvMap.get(n.gvhd_id) : undefined;
          const mems = luots.filter((l) => l.nhom_de_tai_id === n.id);
          const tbMembers = tb
            ? state.thanh_vien_hds
                .filter((m) => m.tieu_ban_id === tb.id)
                .sort((a, b) => a.thu_tu - b.thu_tu)
            : [];
          const myNote = getMyNote(n.id);
          const allNotes = getAllNotesForGroup(n.id);
          const otherNotes =
            currentUser.mode === "lecturer"
              ? allNotes.filter((x) => x.giang_vien_id !== currentUser.giang_vien_id && (x.ghi_chu.trim() || x.da_doc))
              : allNotes.filter((x) => x.ghi_chu.trim() || x.da_doc);
          const canEditMyNote =
            !isLocked &&
            currentUser.mode === "lecturer" &&
            perms.canEditSubcommitteeNotes(n.tieu_ban_id || "");
          const mySeat =
            currentUser.mode === "lecturer" && tb
              ? tbMembers.find((m) => m.giang_vien_id === currentUser.giang_vien_id)
              : undefined;
          const canGradeSeat = mySeat && !isLocked && perms.canGradeMemberId(mySeat.id);

          return (
            <div
              key={n.id}
              className={`rounded-xl border bg-white p-4 space-y-3 transition-colors ${
                isGroupReadForCurrentUser(n.id) ? "border-emerald-200 bg-emerald-50/15" : "border-slate-200"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                      #{idx + 1} · {n.ma_nhom}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                      <Users className="h-3 w-3" />
                      {mems.length > 1 ? `Nhóm ${mems.length} SV` : "Cá nhân"}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {tb ? `${tb.ten_tieu_ban} · ${tb.phong || ""}` : "Chưa gán tiểu ban"}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{n.ten_de_tai}</h3>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span>
                      GVHD: <b>{formatGVName(gv)}</b>
                    </span>
                    <span>
                      SV:{" "}
                      {mems.map((l, i) => {
                        const sv = svMap.get(l.sinh_vien_mssv);
                        return (
                          <React.Fragment key={l.id}>
                            {i > 0 && ", "}
                            <button
                              onClick={() => openStudentTimeline(l.sinh_vien_mssv)}
                              className="text-indigo-700 hover:underline font-medium"
                            >
                              {l.sinh_vien_mssv} {sv ? `${sv.ho_dem} ${sv.ten}` : ""}
                            </button>
                          </React.Fragment>
                        );
                      })}
                    </span>
                  </div>
                  {tbMembers.length > 0 && (
                    <div className="text-[11px] text-slate-400">
                      HĐ:{" "}
                      {tbMembers
                        .map((m) => `${m.snapshot_ho_ten} (${VAI_TRO_HD_LABEL[m.vai_tro]})`)
                        .join(" · ")}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {n.link_drive_thu_muc ? (
                    <a
                      href={n.link_drive_thu_muc}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                    >
                      <FolderOpen className="h-4 w-4" />
                      Mở Drive báo cáo
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Chưa nộp link Drive
                    </span>
                  )}

                  {currentUser.mode === "lecturer" && (
                    <button
                      disabled={!canEditMyNote}
                      onClick={() =>
                        upsertPreDefenseNote(n.id, currentUser.giang_vien_id, {
                          da_doc: !myNote?.da_doc,
                        })
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        myNote?.da_doc
                          ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      } ${!canEditMyNote ? "opacity-60 cursor-not-allowed" : ""}`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {myNote?.da_doc ? "Tôi đã đọc" : "Đánh dấu đã đọc"}
                    </button>
                  )}

                  {canGradeSeat && mySeat && mems[0] && rubric && (
                    <button
                      onClick={() => openRubricFor(mems[0], mySeat)}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      Chấm Rubric
                    </button>
                  )}
                </div>
              </div>

              {currentUser.mode === "lecturer" && (
                <div className="text-xs">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Ghi chú / Câu hỏi phản biện của riêng bạn (không ghi đè thành viên khác):
                  </label>
                  <textarea
                    rows={2}
                    disabled={!canEditMyNote}
                    value={myNote?.ghi_chu || ""}
                    onChange={(e) =>
                      upsertPreDefenseNote(n.id, currentUser.giang_vien_id, {
                        ghi_chu: e.target.value,
                      })
                    }
                    placeholder="Nhập câu hỏi hoặc nhận xét khi đọc cuốn báo cáo..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:bg-white disabled:opacity-60"
                  />
                </div>
              )}

              {(otherNotes.length > 0 || n.ghi_chu_doc_truoc) && (
                <div className="space-y-1.5 rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-[11px]">
                  <div className="flex items-center gap-1 font-semibold text-slate-600">
                    <MessageSquare className="h-3 w-3" />
                    {currentUser.mode === "admin"
                      ? `Trạng thái đọc & ghi chú các thành viên (${otherNotes.length}):`
                      : `Ghi chú của đồng nghiệp trong tiểu ban (${otherNotes.length}):`}
                  </div>
                  {otherNotes.map((note) => {
                    const author = gvMap.get(note.giang_vien_id);
                    return (
                      <div key={note.id} className="flex items-start justify-between gap-2 text-slate-700">
                        <div>
                          <span className="font-semibold text-slate-900">{formatGVName(author)}:</span>{" "}
                          {note.ghi_chu ? note.ghi_chu : <span className="italic text-slate-400">Chưa ghi nhận xét</span>}
                        </div>
                        {note.da_doc && (
                          <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Đã đọc
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {otherNotes.length === 0 && n.ghi_chu_doc_truoc && (
                    <div className="text-slate-600">{n.ghi_chu_doc_truoc}</div>
                  )}
                </div>
              )}

              {canGradeSeat && mySeat && mems.length > 1 && rubric && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                  <span className="text-slate-500">Chấm Rubric từng SV:</span>
                  {mems.map((l) => {
                    const sv = svMap.get(l.sinh_vien_mssv);
                    const sc = state.diem_thanh_vien_hds.find(
                      (d) => d.luot_id === l.id && d.thanh_vien_id === mySeat.id
                    );
                    return (
                      <button
                        key={l.id}
                        onClick={() => openRubricFor(l, mySeat)}
                        className="rounded border border-indigo-200 bg-white px-2 py-0.5 font-medium text-indigo-700 hover:bg-indigo-50"
                      >
                        {sv ? `${sv.ten} (${l.sinh_vien_mssv})` : l.sinh_vien_mssv}
                        {sc ? `: ${sc.diem}` : ""}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {rubricTarget && rubric && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Chấm Rubric — {rubric.ten_rubric}</h3>
                <div className="text-xs text-slate-500">
                  SV: <b>{rubricTarget.luot.sinh_vien_mssv}</b> · Giám khảo:{" "}
                  <b>{rubricTarget.member.snapshot_ho_ten}</b>
                </div>
              </div>
              <button onClick={() => setRubricTarget(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {rubric.tieu_chi.map((c) => (
                <div key={c.id} className="space-y-1.5 rounded-lg border border-slate-200 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      <span className="mr-1.5 rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] text-indigo-700">
                        {c.ma_clo}
                      </span>
                      {c.ten_tieu_chi}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-slate-500">{c.trong_so}%</span>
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
                          values: { ...rubricTarget.values, [c.id]: Number.isNaN(v) ? 0 : v },
                        });
                      }}
                      className="w-16 rounded border border-slate-200 px-2 py-1 text-center font-mono font-semibold"
                    />
                  </div>
                </div>
              ))}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nhận xét tổng quát</label>
                <textarea
                  rows={3}
                  value={rubricTarget.nhanXet}
                  onChange={(e) => setRubricTarget({ ...rubricTarget, nhanXet: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 p-2.5 text-xs outline-none focus:border-indigo-500"
                  placeholder="Góp ý chuyên môn cho sinh viên..."
                />
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3">
              <div className="text-xs text-slate-600">
                Tổng Rubric:{" "}
                <b className="font-mono text-base text-indigo-700">
                  {roundHalfUp(
                    rubric.tieu_chi.reduce(
                      (a, c) => a + (rubricTarget.values[c.id] ?? 0) * c.trong_so,
                      0
                    ) / (rubric.tieu_chi.reduce((a, c) => a + c.trong_so, 0) || 100),
                    2
                  ).toFixed(2)}
                </b>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setRubricTarget(null)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold"
                >
                  Hủy
                </button>
                <button
                  onClick={saveRubric}
                  className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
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

export default function PreDefenseReviewPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">Đang tải...</div>}>
      <PreDefenseReviewInner />
    </Suspense>
  );
}
