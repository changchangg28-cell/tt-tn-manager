"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, Users } from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { resolveSystemPermissions } from "@/lib/permissions";
import { computeStudentStatus, formatScore } from "@/lib/scoring";
import { TRANG_THAI_HP_LABEL, normalizeVietnamese } from "@/types";

export default function StudentsPage() {
  const router = useRouter();
  const { state, currentUser, openStudentTimeline, createBatch } = useAppStore();
  const sysPerms = useMemo(
    () => resolveSystemPermissions(currentUser, state.dot_bao_caos, state.cai_dat),
    [currentUser, state.dot_bao_caos, state.cai_dat]
  );
  const [tab, setTab] = useState<"all" | "retake">("all");
  const [query, setQuery] = useState("");
  const [khoaFilter, setKhoaFilter] = useState("all");
  const [selectedRetake, setSelectedRetake] = useState<string[]>([]);

  const enriched = useMemo(
    () =>
      state.sinh_viens.map((sv) => ({
        sv,
        tt: computeStudentStatus(sv.mssv, "TT", state.luot_bao_caos, state.dot_bao_caos, state.diem_thanh_vien_hds, state.cai_dat),
        tn: computeStudentStatus(sv.mssv, "TN", state.luot_bao_caos, state.dot_bao_caos, state.diem_thanh_vien_hds, state.cai_dat),
      })),
    [state]
  );

  const filtered = enriched.filter(({ sv, tt, tn }) => {
    if (tab === "retake" && tt.status !== "cho_lam_lai" && tn.status !== "cho_lam_lai") return false;
    if (khoaFilter !== "all" && sv.khoa_hoc !== khoaFilter) return false;
    if (query.trim()) {
      const q = normalizeVietnamese(query);
      return (
        sv.mssv.includes(q) ||
        normalizeVietnamese(`${sv.ho_dem} ${sv.ten}`).includes(q) ||
        normalizeVietnamese(sv.lop).includes(q)
      );
    }
    return true;
  });

  const badge = (status: string, score: number | null) => {
    const cls =
      status === "dat"
        ? "bg-emerald-50 text-emerald-700"
        : status === "dang_lam"
        ? "bg-amber-50 text-amber-700"
        : status === "cho_lam_lai"
        ? "bg-rose-50 text-rose-700"
        : "bg-slate-100 text-slate-500";
    return (
      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>
        {TRANG_THAI_HP_LABEL[status as keyof typeof TRANG_THAI_HP_LABEL]}
        {score !== null && <span className="tabular-nums">({formatScore(score, 1)})</span>}
      </span>
    );
  };

  const handleCreateRetakeBatch = () => {
    if (selectedRetake.length === 0) return;
    const dot = createBatch({
      ten_dot: `Tốt nghiệp Lần 2 (Gộp đa khóa)`,
      hoc_phan: "TN",
      loai_dot: "lan_2",
      thang: 8,
      nam: 2026,
      trong_so_gvhd: state.cai_dat.tn_trong_so_gvhd,
      trong_so_hd: state.cai_dat.tn_trong_so_hd,
      initialStudents: selectedRetake,
    });
    if (!dot) return;
    router.push(`/batch?id=${dot.id}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Hồ sơ Sinh viên</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Một hồ sơ dùng chung mọi khóa & đợt; bấm vào sinh viên để xem Academic Timeline.
          </p>
        </div>
        {tab === "retake" && selectedRetake.length > 0 && sysPerms.canCreateBatch && (
          <button
            onClick={handleCreateRetakeBatch}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <Plus className="h-4 w-4" />
            Gộp {selectedRetake.length} SV vào Đợt lần 2 mới
          </button>
        )}
      </div>

      {/* Tabs + Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
        <div className="flex gap-1.5">
          <button
            onClick={() => setTab("all")}
            className={`rounded-lg px-3 py-1.5 font-semibold ${
              tab === "all" ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Tất cả ({state.sinh_viens.length})
          </button>
          <button
            onClick={() => setTab("retake")}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold ${
              tab === "retake" ? "bg-rose-50 text-rose-700" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Chờ làm lại (
            {enriched.filter((x) => x.tt.status === "cho_lam_lai" || x.tn.status === "cho_lam_lai").length}
            )
          </button>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm MSSV, tên, lớp..."
              className="rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 outline-none focus:border-indigo-500 focus:bg-white"
            />
          </div>
          <select
            value={khoaFilter}
            onChange={(e) => setKhoaFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium"
          >
            <option value="all">Mọi khóa</option>
            <option value="K2022">K2022</option>
            <option value="K2023">K2023</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {tab === "retake" && <th className="px-3 py-3 w-10">Chọn</th>}
              <th className="px-4 py-3">MSSV</th>
              <th className="px-4 py-3">Họ đệm</th>
              <th className="px-3 py-3">Tên</th>
              <th className="px-3 py-3">Lớp / Khóa</th>
              <th className="px-4 py-3">Thực tập (TT)</th>
              <th className="px-4 py-3">Tốt nghiệp (TN)</th>
              <th className="px-4 py-3">Ghi chú</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map(({ sv, tt, tn }) => (
              <tr key={sv.mssv} className="hover:bg-indigo-50/30">
                {tab === "retake" && (
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={selectedRetake.includes(sv.mssv)}
                      onChange={(e) =>
                        setSelectedRetake((prev) =>
                          e.target.checked ? [...prev, sv.mssv] : prev.filter((x) => x !== sv.mssv)
                        )
                      }
                    />
                  </td>
                )}
                <td className="px-4 py-2.5 font-mono font-semibold text-indigo-700">
                  <button onClick={() => openStudentTimeline(sv.mssv)} className="hover:underline">
                    {sv.mssv}
                  </button>
                </td>
                <td className="px-4 py-2.5 text-slate-700">{sv.ho_dem}</td>
                <td className="px-3 py-2.5 font-semibold text-slate-900">{sv.ten}</td>
                <td className="px-3 py-2.5 text-slate-500">
                  {sv.lop} · {sv.khoa_hoc}
                </td>
                <td className="px-4 py-2.5">{badge(tt.status, tt.diem_cao_nhat)}</td>
                <td className="px-4 py-2.5">{badge(tn.status, tn.diem_cao_nhat)}</td>
                <td className="px-4 py-2.5 text-slate-400">{sv.ghi_chu || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
