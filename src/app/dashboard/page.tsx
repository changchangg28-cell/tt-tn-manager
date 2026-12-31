"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FolderKanban,
  FolderOpen,
  GraduationCap,
  Users,
} from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { resolveBatchPermissions, resolveSystemPermissions } from "@/lib/permissions";
import { computeBatchProgress, computeLuotResult, computeStudentStatus, roundHalfUp } from "@/lib/scoring";
import { CohortProgressChart, RubricRadarChart, ScoreHistogramChart } from "@/components/charts/DashboardCharts";
import { TRANG_THAI_DOT_LABEL, formatGVName } from "@/types";

export default function DashboardPage() {
  const { state, currentUser } = useAppStore();

  const sysPerms = useMemo(
    () => resolveSystemPermissions(currentUser, state.dot_bao_caos, state.cai_dat),
    [currentUser, state.dot_bao_caos, state.cai_dat]
  );

  const isManager = sysPerms.isAdmin || sysPerms.isAnyTruongHD;

  const kpis = useMemo(() => {
    const retakeSet = new Set<string>();
    for (const sv of state.sinh_viens) {
      const tt = computeStudentStatus(sv.mssv, "TT", state.luot_bao_caos, state.dot_bao_caos, state.diem_thanh_vien_hds, state.cai_dat);
      const tn = computeStudentStatus(sv.mssv, "TN", state.luot_bao_caos, state.dot_bao_caos, state.diem_thanh_vien_hds, state.cai_dat);
      if (tt.status === "cho_lam_lai" || tn.status === "cho_lam_lai") retakeSet.add(sv.mssv);
    }
    const openBatches = state.dot_bao_caos.filter((d) => d.trang_thai !== "da_khoa").length;
    const totalGroups = state.nhom_de_tais.length;
    const driveGroups = state.nhom_de_tais.filter((n) => (n.link_drive_thu_muc || "").trim() !== "").length;
    return {
      totalSV: state.sinh_viens.length,
      openBatches,
      retakeCount: retakeSet.size,
      drivePct: totalGroups > 0 ? Math.round((driveGroups / totalGroups) * 100) : 0,
      driveGroups,
      totalGroups,
    };
  }, [state]);

  const cohortChartData = useMemo(() => {
    const combos = [
      { khoa: "K2022", hp: "TN" as const, name: "K2022 · TN" },
      { khoa: "K2023", hp: "TT" as const, name: "K2023 · TT" },
      { khoa: "K2023", hp: "TN" as const, name: "K2023 · TN" },
    ];
    return combos.map((c) => {
      const svs = state.sinh_viens.filter((s) => s.khoa_hoc === c.khoa);
      const out = { name: c.name, dat: 0, dang_lam: 0, cho_lam_lai: 0, chua_lam: 0 };
      for (const s of svs) {
        const st = computeStudentStatus(s.mssv, c.hp, state.luot_bao_caos, state.dot_bao_caos, state.diem_thanh_vien_hds, state.cai_dat).status;
        out[st]++;
      }
      return out;
    });
  }, [state]);

  const scoreHistData = useMemo(() => {
    const bins = [
      { range: "0–4.9", min: 0, max: 4.99, count: 0, color: "#EF4444" },
      { range: "5.0–6.4", min: 5, max: 6.49, count: 0, color: "#F59E0B" },
      { range: "6.5–7.9", min: 6.5, max: 7.99, count: 0, color: "#3B82F6" },
      { range: "8.0–8.9", min: 8, max: 8.99, count: 0, color: "#10B981" },
      { range: "9.0–10", min: 9, max: 10.1, count: 0, color: "#4F46E5" },
    ];
    const dotMap = new Map(state.dot_bao_caos.map((d) => [d.id, d]));
    for (const l of state.luot_bao_caos) {
      const dot = dotMap.get(l.dot_id);
      if (!dot) continue;
      const res = computeLuotResult(l, dot, state.diem_thanh_vien_hds, state.cai_dat);
      if (res.diem_tong === null) continue;
      const bin = bins.find((b) => res.diem_tong! >= b.min && res.diem_tong! <= b.max);
      if (bin) bin.count++;
    }
    return bins;
  }, [state]);

  const { radarData, rubricSampleCount } = useMemo(() => {
    const rubric =
      state.rubrics.find((r) => r.hoc_phan === "TN" && r.ap_dung_cho === "hoi_dong" && r.dang_su_dung) ||
      state.rubrics[0];
    if (!rubric) return { radarData: [], rubricSampleCount: 0 };

    const matchingScores = state.diem_thanh_vien_hds.filter(
      (d) => d.chi_tiet_rubric && Object.keys(d.chi_tiet_rubric).length > 0
    );
    const data = rubric.tieu_chi.map((c) => {
      const vals = matchingScores
        .map((d) => d.chi_tiet_rubric?.[c.id])
        .filter((v): v is number => typeof v === "number" && !Number.isNaN(v));
      const avg = vals.length > 0 ? roundHalfUp(vals.reduce((a, b) => a + b, 0) / vals.length, 2) : 0;
      const shortName = c.ten_tieu_chi.split("&")[0].trim().split(" ").slice(0, 2).join(" ");
      return {
        clo: `${c.ma_clo} ${shortName}`,
        avg,
        target: c.ma_clo === "CLO3" ? 7.5 : 7.0,
      };
    });
    return { radarData: data, rubricSampleCount: matchingScores.length };
  }, [state.rubrics, state.diem_thanh_vien_hds]);

  const batchProgressList = useMemo(
    () =>
      state.dot_bao_caos.map((dot) => ({
        dot,
        progress: computeBatchProgress(
          dot,
          state.nhom_de_tais,
          state.luot_bao_caos,
          state.tieu_bans,
          state.thanh_vien_hds,
          state.diem_thanh_vien_hds,
          state.cai_dat
        ),
      })),
    [state]
  );

  // Welcoming simple Lecturer Home for regular council members
  if (!isManager) {
    const activeGV =
      currentUser.mode === "lecturer"
        ? state.giang_viens.find((g) => g.id === currentUser.giang_vien_id)
        : undefined;
    const myBatches = state.dot_bao_caos.filter(
      (dot) =>
        resolveBatchPermissions(
          currentUser,
          dot,
          state.tieu_bans,
          state.thanh_vien_hds,
          state.cai_dat
        ).hasAnyBatchAccess
    );

    return (
      <div className="space-y-6 max-w-4xl">
        <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-6 space-y-2">
          <div className="text-xs font-semibold text-indigo-700">Trang chủ Giảng viên</div>
          <h1 className="text-2xl font-bold text-slate-900">
            Xin chào, {formatGVName(activeGV)}
          </h1>
          <p className="text-sm text-slate-600">
            Mọi thao tác chấm bài, đọc báo cáo Drive và xuất bảng điểm đều nằm gọn trên 1 màn hình đơn giản.
          </p>
        </div>

        {/* 3-Step Visual Guide */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-sky-700">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-600 text-xs font-bold text-white">
                1
              </span>
              <FolderOpen className="h-4 w-4" />
              <span className="text-xs font-bold">Mở tài liệu Drive</span>
            </div>
            <p className="text-xs text-slate-500">
              Bấm nút <b>Mở tài liệu Drive</b> trên từng đề tài để đọc trước cuốn báo cáo của sinh viên.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-indigo-700">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                2
              </span>
              <ClipboardCheck className="h-4 w-4" />
              <span className="text-xs font-bold">Nhập điểm / Chấm Rubric</span>
            </div>
            <p className="text-xs text-slate-500">
              Gõ trực tiếp điểm 0–10 hoặc bấm <b>Chấm Rubric</b>; điểm tự lưu ngay khi nhập.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-700">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                3
              </span>
              <Download className="h-4 w-4" />
              <span className="text-xs font-bold">Xuất bảng điểm</span>
            </div>
            <p className="text-xs text-slate-500">
              Tải file Excel bảng điểm của tiểu ban (nếu vai trò của bạn được cấp quyền xuất file).
            </p>
          </div>
        </div>

        {/* Assigned Batch Cards */}
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Đợt chấm của bạn</h2>
          {myBatches.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              Hiện tại bạn chưa được phân công vào tiểu ban nào.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myBatches.map((dot) => {
                const bp = resolveBatchPermissions(
                  currentUser,
                  dot,
                  state.tieu_bans,
                  state.thanh_vien_hds,
                  state.cai_dat
                );
                let totalSV = 0;
                let gradedSV = 0;
                for (const seat of bp.myCouncilEntries) {
                  const tbLuots = state.luot_bao_caos.filter(
                    (l) =>
                      l.dot_id === dot.id &&
                      l.tieu_ban_id === seat.tieu_ban_id &&
                      l.trang_thai_du_thi === "binh_thuong"
                  );
                  totalSV += tbLuots.length;
                  gradedSV += tbLuots.filter((l) =>
                    state.diem_thanh_vien_hds.some(
                      (d) => d.luot_id === l.id && d.thanh_vien_id === seat.id
                    )
                  ).length;
                }
                const pct = totalSV > 0 ? Math.round((gradedSV / totalSV) * 100) : 0;

                return (
                  <div
                    key={dot.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-sm"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-slate-900">{dot.ten_dot}</h3>
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {TRANG_THAI_DOT_LABEL[dot.trang_thai]}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {bp.roleBadges.map((b, i) => (
                          <span
                            key={i}
                            className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700"
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">Tiến độ chấm của bạn</span>
                        <span className="font-bold text-indigo-700 tabular-nums">
                          {gradedSV} / {totalSV} SV ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            totalSV > 0 && gradedSV === totalSV ? "bg-emerald-500" : "bg-indigo-600"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <Link
                      href={`/batch?id=${dot.id}`}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
                    >
                      Vào chấm bài
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Tổng quan Hệ thống TT & TN</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Theo dõi tiến độ các khóa, việc cần làm theo từng đợt và tỷ lệ nộp Drive đọc trước.
          </p>
        </div>
        <Link
          href="/batches"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Quản lý đợt báo cáo
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Tổng sinh viên</span>
            <GraduationCap className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{kpis.totalSV}</div>
          <div className="mt-1 text-[11px] text-slate-400">K2022 (23) · K2023 (31)</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Đợt chưa khóa</span>
            <FolderKanban className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{kpis.openBatches}</div>
          <div className="mt-1 text-[11px] text-slate-400">Trên tổng {state.dot_bao_caos.length} đợt</div>
        </div>
        <Link href="/students?tab=retake" className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 hover:bg-rose-50 transition-colors">
          <div className="flex items-center justify-between text-xs text-rose-700 font-medium">
            <span>Chờ làm lại (đa khóa)</span>
            <Users className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-rose-700">{kpis.retakeCount}</div>
          <div className="mt-1 text-[11px] text-rose-600">Bấm để xem & gộp đợt lần 2 →</div>
        </Link>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Đã nộp link Drive</span>
            <FolderOpen className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{kpis.drivePct}%</div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {kpis.driveGroups}/{kpis.totalGroups} nhóm/đề tài có thư mục
          </div>
        </div>
      </div>

      {/* Cohort Flow + Todo Stepper */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Tiến độ sinh viên theo khóa & học phần
          </h2>
          <CohortProgressChart data={cohortChartData} />
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Việc cần làm theo đợt</h2>
          <div className="space-y-3">
            {batchProgressList.map(({ dot, progress }) => {
              const steps = [
                { num: 1, ok: progress.b1_ok, label: "DS" },
                { num: 2, ok: progress.b2_ok, label: "TB" },
                { num: 3, ok: progress.b3_ok, label: "Điểm" },
                { num: 4, ok: progress.b4_ok, label: "ĐC" },
                { num: 5, ok: progress.b5_ok, label: "QĐ" },
                { num: 6, ok: progress.b6_ok, label: "Khóa" },
              ];
              return (
                <div key={dot.id} className="rounded-xl border border-slate-200 p-3.5 space-y-2.5 bg-slate-50/40">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/batch?id=${dot.id}`}
                        className="text-sm font-semibold text-slate-900 hover:text-indigo-700"
                      >
                        {dot.ten_dot}
                      </Link>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {progress.so_nhom} nhóm · {progress.tong_sv} SV · Trọng số {dot.trong_so_gvhd}/{dot.trong_so_hd}
                      </div>
                    </div>
                    <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600 shrink-0">
                      {TRANG_THAI_DOT_LABEL[dot.trang_thai]}
                    </span>
                  </div>

                  <div className="grid grid-cols-6 gap-1">
                    {steps.map((s) => (
                      <div
                        key={s.num}
                        className={`rounded-md py-1 text-center text-[10px] font-semibold border ${
                          s.ok
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 bg-white text-slate-400"
                        }`}
                      >
                        {s.ok ? <CheckCircle2 className="h-3 w-3 inline mr-0.5" /> : null}
                        {s.label}
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap gap-2">
                      {progress.so_nhom_chua_gan_tb > 0 && (
                        <span className="text-amber-700 font-medium inline-flex items-center gap-0.5">
                          <AlertTriangle className="h-3 w-3" />
                          {progress.so_nhom_chua_gan_tb} nhóm chưa gán TB
                        </span>
                      )}
                      {progress.sv_canh_bao_lech_hd > 0 && (
                        <span className="text-amber-700 font-medium inline-flex items-center gap-0.5">
                          <AlertTriangle className="h-3 w-3" />
                          {progress.sv_canh_bao_lech_hd} SV lệch điểm HĐ
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/batch/review?id=${dot.id}`}
                        className="text-sky-700 font-semibold hover:underline"
                      >
                        Tài liệu Drive
                      </Link>
                      <Link
                        href={`/batch?id=${dot.id}`}
                        className="text-indigo-700 font-semibold hover:underline"
                      >
                        Mở đợt →
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Analytics Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Phổ điểm tổng hợp</h2>
          <ScoreHistogramChart data={scoreHistData} />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Mức đạt tiêu chí Rubric CLO{" "}
              <span className="text-[11px] font-normal text-slate-400">
                ({rubricSampleCount} phiếu chấm thực)
              </span>
            </h2>
            <Link href="/analytics" className="text-xs font-medium text-indigo-600 hover:underline">
              Xem kiểm định →
            </Link>
          </div>
          <RubricRadarChart data={radarData} />
        </div>
      </div>
    </div>
  );
}
