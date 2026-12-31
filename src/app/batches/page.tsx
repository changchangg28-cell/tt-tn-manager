"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Crown, FolderOpen, Lock, Plus, Radio, X } from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { resolveBatchPermissions, resolveSystemPermissions } from "@/lib/permissions";
import { HocPhan, LoaiDot, TRANG_THAI_DOT_LABEL, formatGVName } from "@/types";
import { computeBatchProgress, computeStudentStatus } from "@/lib/scoring";

export default function BatchesPage() {
  const router = useRouter();
  const { state, currentUser, createBatch } = useAppStore();
  const [showCreate, setShowCreate] = useState(false);

  const [tenDot, setTenDot] = useState("");
  const [hocPhan, setHocPhan] = useState<HocPhan>("TN");
  const [loaiDot, setLoaiDot] = useState<LoaiDot>("chinh_thuc");
  const [thang, setThang] = useState(12);
  const [nam, setNam] = useState(2026);
  const [wGVHD, setWGVHD] = useState(20);
  const [chairId, setChairId] = useState<string>(state.giang_viens[0]?.id || "");
  const [driveDot, setDriveDot] = useState("");
  const [includeRetake, setIncludeRetake] = useState(false);

  const sysPerms = useMemo(
    () => resolveSystemPermissions(currentUser, state.dot_bao_caos, state.cai_dat),
    [currentUser, state.dot_bao_caos, state.cai_dat]
  );

  const isManager = sysPerms.isAdmin || sysPerms.isAnyTruongHD;

  const retakeSVs = useMemo(() => {
    return state.sinh_viens.filter(
      (sv) =>
        computeStudentStatus(
          sv.mssv,
          hocPhan,
          state.luot_bao_caos,
          state.dot_bao_caos,
          state.diem_thanh_vien_hds,
          state.cai_dat
        ).status === "cho_lam_lai"
    );
  }, [hocPhan, state]);

  const handleCreate = () => {
    if (!tenDot.trim() || !sysPerms.canCreateBatch) return;
    const dot = createBatch({
      ten_dot: tenDot.trim(),
      hoc_phan: hocPhan,
      loai_dot: loaiDot,
      thang,
      nam,
      trong_so_gvhd: wGVHD,
      trong_so_hd: 100 - wGVHD,
      truong_hoi_dong_id: chairId || undefined,
      link_drive_dot: driveDot.trim(),
      initialStudents: includeRetake ? retakeSVs.map((s) => s.mssv) : [],
    });
    if (!dot) return;
    setShowCreate(false);
    router.push(`/batch?id=${dot.id}`);
  };

  const gvMap = new Map(state.giang_viens.map((g) => [g.id, g]));

  // Simplified view for regular lecturers (Thành viên / Thư ký / Trưởng tiểu ban)
  if (!isManager) {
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
      <div className="space-y-5 max-w-4xl">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Đợt chấm của tôi</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Chọn đợt bên dưới để đọc tài liệu Google Drive và chấm điểm cho tiểu ban của bạn.
          </p>
        </div>

        {myBatches.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-2">
            <div className="text-sm font-semibold text-slate-800">
              Bạn chưa được phân công vào tiểu ban nào
            </div>
            <p className="text-xs text-slate-500">
              Khi Trưởng Hội đồng hoặc Admin xếp lịch bảo vệ, đợt chấm sẽ xuất hiện ở đây.
            </p>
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
              const myTBIds = new Set(bp.myCouncilEntries.map((m) => m.tieu_ban_id));
              const myTBs = state.tieu_bans.filter((t) => myTBIds.has(t.id));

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
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          dot.hoc_phan === "TN"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-sky-50 text-sky-700"
                        }`}
                      >
                        {dot.hoc_phan === "TN" ? "Tốt nghiệp" : "Thực tập"}
                      </span>
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                        {TRANG_THAI_DOT_LABEL[dot.trang_thai]}
                      </span>
                    </div>
                    <h2 className="text-base font-bold text-slate-900">{dot.ten_dot}</h2>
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
                    <div className="space-y-1 text-xs text-slate-600 pt-1">
                      {myTBs.map((tb) => (
                        <div key={tb.id}>
                          <b>{tb.ten_tieu_ban}</b>
                          {tb.phong ? ` · Phòng ${tb.phong}` : ""}
                          {tb.ngay_bao_ve ? ` · ${tb.ngay_bao_ve}` : ""}
                          {tb.gio_bat_dau ? ` (${tb.gio_bat_dau}–${tb.gio_ket_thuc || ""})` : ""}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Tiến độ chấm của bạn</span>
                      <span className="font-bold text-indigo-700 tabular-nums">
                        Đã chấm {gradedSV} / {totalSV} SV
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

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <Link
                      href={`/batch/live?id=${dot.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                    >
                      <Radio className="h-3.5 w-3.5 text-rose-500" />
                      Phòng bảo vệ
                    </Link>
                    <Link
                      href={`/batch?id=${dot.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm"
                    >
                      Vào chấm bài
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Đợt báo cáo</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Mỗi đợt ứng với một bộ quyết định riêng, có Trưởng Hội đồng, snapshot trọng số và thể thức độc lập.
          </p>
        </div>
        {sysPerms.canCreateBatch && (
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Tạo đợt mới
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {state.dot_bao_caos.map((dot) => {
          const p = computeBatchProgress(
            dot,
            state.nhom_de_tais,
            state.luot_bao_caos,
            state.tieu_bans,
            state.thanh_vien_hds,
            state.diem_thanh_vien_hds,
            state.cai_dat
          );
          const bp = resolveBatchPermissions(
            currentUser,
            dot,
            state.tieu_bans,
            state.thanh_vien_hds,
            state.cai_dat
          );
          const chair = dot.truong_hoi_dong_id ? gvMap.get(dot.truong_hoi_dong_id) : undefined;
          return (
            <div key={dot.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        dot.hoc_phan === "TN"
                          ? "bg-indigo-50 text-indigo-700"
                          : "bg-sky-50 text-sky-700"
                      }`}
                    >
                      {dot.hoc_phan}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {dot.loai_dot === "lan_2" ? "Đợt làm lại (Lần 2)" : dot.loai_dot === "bo_sung" ? "Bổ sung" : "Chính thức"}
                    </span>
                    {dot.trang_thai === "da_khoa" && (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                        <Lock className="h-2.5 w-2.5" /> Đã khóa
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/batch?id=${dot.id}`}
                    className="mt-2 block text-base font-semibold text-slate-900 hover:text-indigo-700"
                  >
                    {dot.ten_dot}
                  </Link>
                  <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    Mã môn: {dot.ma_mon} · Trọng số: GVHD {dot.trong_so_gvhd}% / HĐ {dot.trong_so_hd}%
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-amber-800">
                    <Crown className="h-3 w-3 text-amber-600" />
                    Trưởng HĐ: <b>{formatGVName(chair)}</b>
                  </div>
                </div>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 shrink-0">
                  {TRANG_THAI_DOT_LABEL[dot.trang_thai]}
                </span>
              </div>

              {currentUser.mode === "lecturer" && (
                <div className="flex flex-wrap gap-1">
                  {bp.roleBadges.map((b, i) => (
                    <span
                      key={i}
                      className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                        bp.hasAnyBatchAccess
                          ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-slate-50 text-slate-400"
                      }`}
                    >
                      {b}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                <div className="rounded-lg bg-slate-50 p-2">
                  <div className="font-bold text-slate-900 tabular-nums">{p.so_nhom}</div>
                  <div className="text-[10px] text-slate-500">Nhóm/ĐT</div>
                </div>
                <div className="rounded-lg bg-slate-50 p-2">
                  <div className="font-bold text-slate-900 tabular-nums">{p.tong_sv}</div>
                  <div className="text-[10px] text-slate-500">Sinh viên</div>
                </div>
                <div className="rounded-lg bg-slate-50 p-2">
                  <div className="font-bold text-sky-700 tabular-nums">
                    {p.so_nhom_co_drive}/{p.so_nhom}
                  </div>
                  <div className="text-[10px] text-slate-500">Có Drive</div>
                </div>
                <div className="rounded-lg bg-slate-50 p-2">
                  <div className="font-bold text-emerald-700 tabular-nums">
                    {p.sv_dat}/{p.tong_sv}
                  </div>
                  <div className="text-[10px] text-slate-500">Đạt</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                <div className="flex items-center gap-2">
                  <Link
                    href={`/batch/review?id=${dot.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 font-semibold text-sky-700 hover:bg-sky-100"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Tài liệu Drive
                  </Link>
                  <Link
                    href={`/batch/live?id=${dot.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Radio className="h-3.5 w-3.5 text-rose-500" />
                    Phòng bảo vệ
                  </Link>
                </div>
                <Link
                  href={`/batch?id=${dot.id}`}
                  className="font-semibold text-indigo-600 hover:underline"
                >
                  {bp.hasAnyBatchAccess ? "Quản lý đợt →" : "Xem quyền"}
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Batch Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">Tạo Đợt báo cáo mới</h3>
              <button onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Tên đợt *</label>
                <input
                  value={tenDot}
                  onChange={(e) => setTenDot(e.target.value)}
                  placeholder="VD: Tốt nghiệp Lần 2 tháng 08/2026"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Học phần</label>
                  <select
                    value={hocPhan}
                    onChange={(e) => {
                      const hp = e.target.value as HocPhan;
                      setHocPhan(hp);
                      setWGVHD(hp === "TT" ? state.cai_dat.tt_trong_so_gvhd : state.cai_dat.tn_trong_so_gvhd);
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                  >
                    <option value="TN">Tốt nghiệp (TN)</option>
                    <option value="TT">Thực tập (TT)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Loại đợt</label>
                  <select
                    value={loaiDot}
                    onChange={(e) => setLoaiDot(e.target.value as LoaiDot)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                  >
                    <option value="chinh_thuc">Chính thức</option>
                    <option value="lan_2">Lần 2 (Gộp làm lại)</option>
                    <option value="bo_sung">Bổ sung</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Trưởng Hội đồng của đợt</label>
                <select
                  value={chairId}
                  onChange={(e) => setChairId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                >
                  <option value="">-- Chưa chỉ định --</option>
                  {state.giang_viens.map((gv) => (
                    <option key={gv.id} value={gv.id}>
                      {formatGVName(gv)} — {gv.chuc_vu}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Tháng</label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={thang}
                    onChange={(e) => setThang(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Năm</label>
                  <input
                    type="number"
                    value={nam}
                    onChange={(e) => setNam(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Trọng số GVHD / HĐ</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={wGVHD}
                    onChange={(e) => setWGVHD(Math.min(100, Math.max(0, Number(e.target.value))))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>
              <div className="text-[11px] text-slate-500">
                Công thức cố định: GVHD <b>{wGVHD}%</b> + Hội đồng <b>{100 - wGVHD}%</b>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Link Drive chung của đợt (tùy chọn)</label>
                <input
                  value={driveDot}
                  onChange={(e) => setDriveDot(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2"
                />
              </div>
              {retakeSVs.length > 0 && (
                <label className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800">
                  <input
                    type="checkbox"
                    checked={includeRetake}
                    onChange={(e) => setIncludeRetake(e.target.checked)}
                  />
                  Tự động gộp {retakeSVs.length} SV đang <b>Chờ làm lại ({hocPhan})</b> vào đợt này
                </label>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button onClick={() => setShowCreate(false)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold">
                Hủy
              </button>
              <button onClick={handleCreate} className="rounded-lg bg-indigo-600 px-4 py-1.5 font-semibold text-white">
                Tạo đợt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
