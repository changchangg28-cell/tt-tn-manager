"use client";

import React, { useMemo } from "react";
import { Building2, FlaskConical } from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { computeLuotResult, roundHalfUp } from "@/lib/scoring";
import {
  RubricRadarChart,
  ScoreHistogramChart,
  SubcommitteeSpreadChart,
} from "@/components/charts/DashboardCharts";

export default function AnalyticsPage() {
  const { state } = useAppStore();

  const spreadData = useMemo(() => {
    const dotMap = new Map(state.dot_bao_caos.map((d) => [d.id, d]));
    return state.tieu_bans
      .map((tb) => {
        const dot = dotMap.get(tb.dot_id);
        if (!dot) return null;
        const scores = state.luot_bao_caos
          .filter((l) => l.tieu_ban_id === tb.id)
          .map((l) => computeLuotResult(l, dot, state.diem_thanh_vien_hds, state.cai_dat).diem_tong)
          .filter((s): s is number => s !== null);
        if (scores.length === 0) return null;
        const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
        return {
          name: `${dot.hoc_phan} · ${tb.ten_tieu_ban}`,
          min: Math.min(...scores),
          avg: roundHalfUp(avg, 2),
          max: Math.max(...scores),
        };
      })
      .filter((x): x is { name: string; min: number; avg: number; max: number } => Boolean(x));
  }, [state]);

  const histData = useMemo(() => {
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
      const b = bins.find((x) => res.diem_tong! >= x.min && res.diem_tong! <= x.max);
      if (b) b.count++;
    }
    return bins;
  }, [state]);

  const partnerStats = useMemo(
    () =>
      state.don_vi_thuc_taps.map((dv) => ({
        dv,
        count: state.luot_bao_caos.filter((l) => l.don_vi_thuc_tap_id === dv.id).length,
      })),
    [state]
  );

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Kiểm định chất lượng & Phân bổ thực tập</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          So sánh độ chặt/lỏng giữa các tiểu ban, mức đạt CLO/PLO tính trực tiếp từ phiếu Rubric và thống kê nơi thực tập.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            So sánh Min / Trung bình / Max theo Tiểu ban
          </h2>
          <SubcommitteeSpreadChart data={spreadData} />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Phổ điểm toàn hệ thống
          </h2>
          <ScoreHistogramChart data={histData} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Radar tiêu chí Rubric CLO{" "}
            <span className="text-[11px] font-normal text-slate-400">
              ({rubricSampleCount} phiếu chấm thực)
            </span>
          </h2>
          <RubricRadarChart data={radarData} />
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Cả khóa thực tập ở đâu? (Lab Khoa vs Doanh nghiệp)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {partnerStats.map(({ dv, count }) => (
              <div
                key={dv.id}
                className="rounded-xl border border-slate-200 p-3.5 flex items-start justify-between gap-2 bg-slate-50/40"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    {dv.loai === "lab_khoa" ? (
                      <FlaskConical className="h-4 w-4 text-indigo-600" />
                    ) : (
                      <Building2 className="h-4 w-4 text-emerald-600" />
                    )}
                    <span className="text-xs font-semibold text-slate-900">{dv.ten_don_vi}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">{dv.dia_chi}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-lg font-bold tabular-nums text-slate-900">{count}</div>
                  <div className="text-[10px] text-slate-400">
                    {dv.chi_tieu_lab ? `/ ${dv.chi_tieu_lab} chỗ` : "SV"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
