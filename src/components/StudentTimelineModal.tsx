"use client";

import React from "react";
import Link from "next/link";
import { ExternalLink, FolderOpen, X, CheckCircle2, Clock, AlertCircle, CircleDashed } from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { computeLuotResult, computeStudentStatus, formatScore } from "@/lib/scoring";
import { TRANG_THAI_HP_LABEL, formatGVName } from "@/types";

export function StudentTimelineModal() {
  const { state, selectedStudentMssv, closeStudentTimeline } = useAppStore();
  if (!selectedStudentMssv) return null;

  const sv = state.sinh_viens.find((s) => s.mssv === selectedStudentMssv);
  if (!sv) return null;

  const tt = computeStudentStatus(sv.mssv, "TT", state.luot_bao_caos, state.dot_bao_caos, state.diem_thanh_vien_hds, state.cai_dat);
  const tn = computeStudentStatus(sv.mssv, "TN", state.luot_bao_caos, state.dot_bao_caos, state.diem_thanh_vien_hds, state.cai_dat);

  const history = state.luot_bao_caos
    .filter((l) => l.sinh_vien_mssv === sv.mssv)
    .map((l) => {
      const dot = state.dot_bao_caos.find((d) => d.id === l.dot_id);
      const nhom = state.nhom_de_tais.find((n) => n.id === l.nhom_de_tai_id);
      const gv = state.giang_viens.find((g) => g.id === l.gvhd_id);
      const tb = state.tieu_bans.find((t) => t.id === l.tieu_ban_id);
      const dv = state.don_vi_thuc_taps.find((x) => x.id === l.don_vi_thuc_tap_id);
      const res = dot ? computeLuotResult(l, dot, state.diem_thanh_vien_hds, state.cai_dat) : null;
      const mates = nhom
        ? state.luot_bao_caos
            .filter((x) => x.nhom_de_tai_id === nhom.id && x.sinh_vien_mssv !== sv.mssv)
            .map((x) => state.sinh_viens.find((s) => s.mssv === x.sinh_vien_mssv))
            .filter(Boolean)
        : [];
      return { l, dot, nhom, gv, tb, dv, res, mates };
    })
    .sort((a, b) => ((b.dot?.nam || 0) * 100 + (b.dot?.thang || 0)) - ((a.dot?.nam || 0) * 100 + (a.dot?.thang || 0)));

  const statusBadge = (status: string, score: number | null) => {
    const map: Record<string, string> = {
      dat: "bg-emerald-50 text-emerald-700 border-emerald-200",
      dang_lam: "bg-amber-50 text-amber-700 border-amber-200",
      cho_lam_lai: "bg-rose-50 text-rose-700 border-rose-200",
      chua_lam: "bg-slate-100 text-slate-600 border-slate-200",
    };
    const Icon =
      status === "dat"
        ? CheckCircle2
        : status === "dang_lam"
        ? Clock
        : status === "cho_lam_lai"
        ? AlertCircle
        : CircleDashed;
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${map[status]}`}>
        <Icon className="h-3.5 w-3.5" />
        {TRANG_THAI_HP_LABEL[status as keyof typeof TRANG_THAI_HP_LABEL]}
        {score !== null && <span className="tabular-nums">({formatScore(score, 1)})</span>}
      </span>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
      onClick={closeStudentTimeline}
    >
      <div
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700">
                {sv.mssv}
              </span>
              <span className="text-xs text-slate-500">
                {sv.lop} · {sv.khoa_hoc}
              </span>
            </div>
            <h2 className="mt-1.5 text-lg font-semibold text-slate-900">
              {sv.ho_dem} {sv.ten}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {sv.email} {sv.sdt ? `· ${sv.sdt}` : ""}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span>Thực tập:</span>
                {statusBadge(tt.status, tt.diem_cao_nhat)}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span>Tốt nghiệp:</span>
                {statusBadge(tn.status, tn.diem_cao_nhat)}
              </div>
            </div>
          </div>
          <button
            onClick={closeStudentTimeline}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-4">
            Dòng thời gian học vụ ({history.length} lượt)
          </h3>
          {history.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              Sinh viên chưa tham gia đợt Thực tập hoặc Tốt nghiệp nào.
            </div>
          ) : (
            <div className="relative space-y-5 pl-5 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
              {history.map(({ l, dot, nhom, gv, tb, dv, res, mates }) => (
                <div key={l.id} className="relative">
                  <span
                    className={`absolute -left-5 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white shadow ${
                      res?.ket_qua === "dat"
                        ? "bg-emerald-500"
                        : res?.ket_qua === "khong_dat"
                        ? "bg-rose-500"
                        : "bg-amber-400"
                    }`}
                  />
                  <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/batch?id=${dot?.id}`}
                            onClick={closeStudentTimeline}
                            className="text-sm font-semibold text-indigo-700 hover:underline"
                          >
                            {dot?.ten_dot}
                          </Link>
                          <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                            Lần {l.lan_thu}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-medium text-slate-800">
                          {nhom?.ten_de_tai || l.ten_de_tai}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-lg font-bold tabular-nums text-slate-900">
                          {formatScore(res?.diem_tong, 1)}
                        </div>
                        <div className="text-[11px] font-medium text-slate-500">
                          {res?.ket_qua === "dat"
                            ? "Đạt"
                            : res?.ket_qua === "khong_dat"
                            ? "Không đạt"
                            : "Chưa có"}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>Nhóm: <b>{nhom?.ma_nhom || "—"}</b></span>
                      <span>GVHD: <b>{formatGVName(gv)}</b></span>
                      <span>Tiểu ban: <b>{tb?.ten_tieu_ban || "Chưa gán"}</b></span>
                      {dv && <span>Đơn vị TT: <b>{dv.ten_don_vi}</b></span>}
                    </div>

                    {mates.length > 0 && (
                      <div className="text-xs text-slate-500">
                        Cùng nhóm với:{" "}
                        {mates.map((m) => `${m!.ho_dem} ${m!.ten} (${m!.mssv})`).join(", ")}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="rounded bg-white border border-slate-200 px-2 py-0.5 text-[11px] tabular-nums text-slate-600">
                        GVHD: {formatScore(l.diem_gvhd, 1)} · HĐ: {formatScore(res?.diem_hd_exact, 2)}
                      </span>
                      {dot?.so_qd_cong_nhan && (
                        <span className="rounded bg-white border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600">
                          QĐ: {dot.so_qd_cong_nhan}
                        </span>
                      )}
                      {nhom?.link_drive_thu_muc && (
                        <a
                          href={nhom.link_drive_thu_muc}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-medium text-sky-700 hover:bg-sky-100"
                        >
                          <FolderOpen className="h-3 w-3" />
                          Mở Drive báo cáo
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
