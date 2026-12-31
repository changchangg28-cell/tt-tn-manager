"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Lock,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  ShieldAlert,
  X,
} from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { resolveBatchPermissions } from "@/lib/permissions";
import { VAI_TRO_HD_LABEL, formatGVName } from "@/types";
import { computeLuotResult, formatScore } from "@/lib/scoring";
import { generateBienBanDocx } from "@/lib/docExport";
import { exportSubcommitteeScoreboardXlsx } from "@/lib/excelIO";

function DefenseLiveInner() {
  const searchParams = useSearchParams();
  const batchId = searchParams.get("id") || "";
  const { state, currentUser, setMemberScore, removeMemberScore, updateLuot, pushToast } =
    useAppStore();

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

  const nhoms = useMemo(() => {
    if (!dot) return [];
    return state.nhom_de_tais.filter((n) => {
      if (n.dot_id !== dot.id) return false;
      if (perms.visibleTieuBanIds === "all") return true;
      return Boolean(n.tieu_ban_id && perms.visibleTieuBanIds.has(n.tieu_ban_id));
    });
  }, [dot, state.nhom_de_tais, perms.visibleTieuBanIds]);

  const [activeNhomId, setActiveNhomId] = useState<string>(nhoms[0]?.id || "");
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [running, setRunning] = useState(false);
  const [qaNotes, setQaNotes] = useState("");
  const [showQR, setShowQR] = useState(false);

  useEffect(() => {
    if (nhoms.length === 0) return;
    if (!activeNhomId || !nhoms.some((n) => n.id === activeNhomId)) {
      setActiveNhomId(nhoms[0].id);
    }
  }, [activeNhomId, nhoms]);

  useEffect(() => {
    if (!activeNhomId) {
      setQaNotes("");
      return;
    }
    const luots = state.luot_bao_caos.filter((l) => l.nhom_de_tai_id === activeNhomId);
    setQaNotes(luots[0]?.noi_dung_hoi_dap || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNhomId]);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [running]);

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
        <h1 className="text-base font-bold text-slate-900">Không có quyền truy cập phòng bảo vệ</h1>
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
  const activeNhom = nhoms.find((n) => n.id === activeNhomId) || nhoms[0];
  const tieuBan = activeNhom?.tieu_ban_id
    ? state.tieu_bans.find((t) => t.id === activeNhom.tieu_ban_id)
    : undefined;
  const tbMembers = tieuBan
    ? state.thanh_vien_hds
        .filter((m) => m.tieu_ban_id === tieuBan.id)
        .sort((a, b) => a.thu_tu - b.thu_tu)
    : [];
  const groupLuots = activeNhom
    ? state.luot_bao_caos.filter((l) => l.nhom_de_tai_id === activeNhom.id)
    : [];
  const svMap = new Map(state.sinh_viens.map((s) => [s.mssv, s]));
  const gvMap = new Map(state.giang_viens.map((g) => [g.id, g]));

  const groupPreDefenseNotes = activeNhom
    ? state.nhom_doc_truoc_tvs.filter(
        (x) => x.nhom_de_tai_id === activeNhom.id && x.ghi_chu.trim().length > 0
      )
    : [];

  const canExportCurrentTB = tieuBan
    ? perms.canExportSubcommitteeScores(tieuBan.id)
    : perms.canExportBatchScores;
  const canEditNotes =
    !isLocked && Boolean(activeNhom && perms.canEditSubcommitteeNotes(activeNhom.tieu_ban_id || ""));

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={`/batch?id=${dot.id}`} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 mb-1">
            <ArrowLeft className="h-3.5 w-3.5" /> Quay lại {dot.ten_dot}
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Phòng bảo vệ trực tiếp</h1>
          <p className="text-xs text-slate-500">
            Đồng hồ bảo vệ, câu hỏi đọc trước của từng thành viên HĐ, lưu biên bản hỏi-đáp & nộp điểm trực tiếp.
          </p>
        </div>
        <button
          onClick={() => setShowQR(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <QrCode className="h-4 w-4" />
          Hiện mã QR + PIN phiên chấm
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700">
            Thứ tự trình bày ({nhoms.length} nhóm)
          </div>
          <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
            {nhoms.map((n, i) => {
              const active = n.id === activeNhom?.id;
              return (
                <button
                  key={n.id}
                  onClick={() => setActiveNhomId(n.id)}
                  className={`flex w-full items-start gap-2.5 px-4 py-3 text-left text-xs transition-colors ${
                    active ? "bg-indigo-50 border-l-4 border-l-indigo-600" : "hover:bg-slate-50"
                  }`}
                >
                  <span className="font-mono font-bold text-slate-500 shrink-0">#{i + 1}</span>
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] font-semibold text-indigo-700">{n.ma_nhom}</div>
                    <div className="truncate font-medium text-slate-800">{n.ten_de_tai}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {activeNhom && (
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 max-w-xl">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-indigo-100 px-2 py-0.5 font-mono text-xs font-bold text-indigo-700">
                      {activeNhom.ma_nhom}
                    </span>
                    <span className="text-xs text-slate-500">
                      {tieuBan ? `${tieuBan.ten_tieu_ban} · ${tieuBan.phong || ""}` : "Chưa gán tiểu ban"}
                    </span>
                    {isLocked && (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                        <Lock className="h-2.5 w-2.5" /> Đã khóa
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 leading-snug">
                    {activeNhom.ten_de_tai}
                  </h2>
                  {activeNhom.link_drive_thu_muc && (
                    <a
                      href={activeNhom.link_drive_thu_muc}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline pt-1"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      Mở báo cáo Google Drive
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                  <div className="font-mono text-3xl font-bold tabular-nums text-slate-900">
                    {mm}:{ss}
                  </div>
                  <div className="mt-2 flex items-center justify-center gap-1.5">
                    <button
                      onClick={() => setRunning((r) => !r)}
                      className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                      {running ? "Dừng" : "Chạy"}
                    </button>
                    <button
                      onClick={() => {
                        setRunning(false);
                        setSecondsLeft(15 * 60);
                      }}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600"
                      title="Đặt lại 15 phút"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>

              {(groupPreDefenseNotes.length > 0 || activeNhom.ghi_chu_doc_truoc) && (
                <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3 text-xs text-sky-900 space-y-1">
                  <div className="font-semibold">Câu hỏi đọc trước của Hội đồng:</div>
                  {groupPreDefenseNotes.length > 0 ? (
                    groupPreDefenseNotes.map((note) => (
                      <div key={note.id}>
                        <b>{formatGVName(gvMap.get(note.giang_vien_id))}:</b> {note.ghi_chu}
                      </div>
                    ))
                  ) : (
                    <div>{activeNhom.ghi_chu_doc_truoc}</div>
                  )}
                </div>
              )}

              <div className="space-y-3 border-t border-slate-100 pt-3">
                <div className="text-xs font-semibold text-slate-700">
                  Trạng thái nộp điểm thành viên HĐ (để trống = xóa điểm, không ghi thành 0):
                </div>
                {groupLuots.map((l) => {
                  const sv = svMap.get(l.sinh_vien_mssv);
                  const res = computeLuotResult(l, dot, state.diem_thanh_vien_hds, state.cai_dat);
                  return (
                    <div key={l.id} className="rounded-lg border border-slate-200 p-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">
                          {l.sinh_vien_mssv} — {sv ? `${sv.ho_dem} ${sv.ten}` : ""}
                        </span>
                        <span className="font-mono font-bold text-indigo-700 tabular-nums">
                          TB HĐ: {formatScore(res.diem_hd_exact, 2)} · Tổng: {formatScore(res.diem_tong, 1)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {tbMembers.map((m) => {
                          const existing = state.diem_thanh_vien_hds.find(
                            (d) => d.luot_id === l.id && d.thanh_vien_id === m.id
                          );
                          const canGrade = !isLocked && perms.canGradeMemberId(m.id);
                          return (
                            <div
                              key={m.id}
                              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${
                                existing ? "border-emerald-200 bg-emerald-50/70" : "border-slate-200 bg-slate-50"
                              }`}
                            >
                              {existing ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                              ) : !canGrade ? (
                                <Lock className="h-3 w-3 text-slate-400" />
                              ) : null}
                              <span>
                                <b>{m.snapshot_ho_ten}</b> ({VAI_TRO_HD_LABEL[m.vai_tro]})
                              </span>
                              <input
                                type="number"
                                min="0"
                                max="10"
                                step="0.1"
                                disabled={!canGrade}
                                placeholder="Điểm"
                                value={existing?.diem ?? ""}
                                onChange={(e) => {
                                  const raw = e.target.value.trim();
                                  if (raw === "") {
                                    removeMemberScore(l.id, m.id);
                                    return;
                                  }
                                  const v = Number(raw);
                                  if (!Number.isNaN(v) && v >= 0 && v <= 10) {
                                    setMemberScore(l.id, m.id, v, "qr_mobile");
                                  }
                                }}
                                title={canGrade ? "Nhập điểm 0–10 hoặc xóa trống để hủy điểm" : "Bạn không có quyền sửa điểm của thành viên này"}
                                className="w-16 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-center font-mono text-xs disabled:bg-slate-100 disabled:text-slate-400"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
                <label className="block font-semibold text-slate-700">Nội dung hỏi - đáp buổi bảo vệ:</label>
                <textarea
                  rows={3}
                  disabled={!canEditNotes}
                  value={qaNotes}
                  onChange={(e) => {
                    const next = e.target.value;
                    setQaNotes(next);
                    groupLuots.forEach((l) => updateLuot(l.id, { noi_dung_hoi_dap: next }));
                  }}
                  placeholder="Ghi tóm tắt câu hỏi của Hội đồng và trả lời của nhóm..."
                  className="w-full rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 disabled:bg-slate-50"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    disabled={!canExportCurrentTB}
                    onClick={async () => {
                      await generateBienBanDocx(
                        dot,
                        activeNhom,
                        groupLuots,
                        state.sinh_viens,
                        tieuBan,
                        tbMembers,
                        state.diem_thanh_vien_hds,
                        state.cai_dat,
                        qaNotes
                      );
                      pushToast(`Đã xuất Biên bản bảo vệ nhóm ${activeNhom.ma_nhom}.`, "success");
                    }}
                    title={canExportCurrentTB ? "Xuất Biên bản bảo vệ (.docx)" : "Vai trò của bạn chưa được cấp quyền xuất file điểm/biên bản"}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 font-semibold ${
                      canExportCurrentTB
                        ? "bg-indigo-600 text-white hover:bg-indigo-700"
                        : "bg-slate-100 text-slate-400 cursor-not-allowed"
                    }`}
                  >
                    {canExportCurrentTB ? <FileText className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                    Xuất Biên bản bảo vệ (.docx)
                  </button>

                  {tieuBan && (
                    <button
                      disabled={!canExportCurrentTB}
                      onClick={() => {
                        exportSubcommitteeScoreboardXlsx(
                          dot,
                          tieuBan,
                          state.nhom_de_tais,
                          state.luot_bao_caos,
                          state.sinh_viens,
                          state.giang_viens,
                          state.thanh_vien_hds,
                          state.diem_thanh_vien_hds,
                          state.cai_dat
                        );
                        pushToast(`Đã xuất bảng điểm ${tieuBan.ten_tieu_ban} (.xlsx).`, "success");
                      }}
                      title={canExportCurrentTB ? `Xuất bảng điểm ${tieuBan.ten_tieu_ban}` : "Vai trò của bạn chưa được cấp quyền xuất file điểm"}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 font-semibold ${
                        canExportCurrentTB
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          : "border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
                      }`}
                    >
                      {canExportCurrentTB ? <Download className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                      Xuất điểm {tieuBan.ten_tieu_ban}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {showQR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Phiên chấm QR (Mô phỏng)</h3>
              <button onClick={() => setShowQR(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mx-auto flex h-44 w-44 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50">
              <QrCode className="h-28 w-28 text-slate-800" />
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500">Mã PIN 6 số tạm thời (hết buổi tự hủy)</div>
              <div className="font-mono text-2xl font-bold tracking-widest text-indigo-700">
                482 910
              </div>
              <div className="text-[11px] text-slate-400">
                {tieuBan?.ten_tieu_ban || "Tiểu ban"} · Kết nối Supabase Realtime ở Chặng 3
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DefenseLivePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">Đang tải...</div>}>
      <DefenseLiveInner />
    </Suspense>
  );
}
