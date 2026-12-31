"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Copy,
  Crown,
  ExternalLink,
  GripVertical,
  Plus,
  Trash2,
  UserPlus,
  Users,
  X,
  Zap,
} from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import {
  DotBaoCao,
  VAI_TRO_HD_LABEL,
  VaiTroHD,
  formatGVName,
} from "@/types";
import { BatchPermissionResult } from "@/lib/permissions";
import { detectSubcommitteeConflicts } from "@/lib/scoring";
import {
  AutoAssignGroupResult,
  AutoAssignLecturerResult,
  previewAutoAssignGroups,
  previewAutoAssignLecturers,
} from "@/lib/autoAssign";

export function Step2Subcommittees({
  dot,
  perms,
}: {
  dot: DotBaoCao;
  perms: BatchPermissionResult;
}) {
  const {
    state,
    setBatchChair,
    addTieuBan,
    deleteTieuBan,
    addCouncilMember,
    updateCouncilMemberRole,
    removeCouncilMember,
    moveNhomToTieuBan,
    applyAutoAssignLecturers,
    applyAutoAssignGroups,
    copyCouncilFromBatch,
  } = useAppStore();

  const locked = dot.trang_thai === "da_khoa";
  const canEdit = !locked && perms.canManageBatch;

  const allTieuBans = state.tieu_bans
    .filter((t) => t.dot_id === dot.id)
    .sort((a, b) => a.thu_tu - b.thu_tu);
  const tieuBans =
    perms.visibleTieuBanIds === "all"
      ? allTieuBans
      : allTieuBans.filter((t) => perms.visibleTieuBanIds !== "all" && perms.visibleTieuBanIds.has(t.id));

  const tbIds = new Set(allTieuBans.map((t) => t.id));
  const members = state.thanh_vien_hds.filter((m) => tbIds.has(m.tieu_ban_id));
  const nhoms = state.nhom_de_tais.filter((n) => n.dot_id === dot.id);
  const luots = state.luot_bao_caos.filter((l) => l.dot_id === dot.id);
  const gvMap = new Map(state.giang_viens.map((g) => [g.id, g]));
  const batchChairGV = dot.truong_hoi_dong_id ? gvMap.get(dot.truong_hoi_dong_id) : undefined;

  const conflicts = useMemo(
    () =>
      detectSubcommitteeConflicts(
        allTieuBans,
        members,
        nhoms,
        dot.cau_hinh_phan_tu_dong?.tranh_gvhd_cham_nhom_minh ?? true
      ),
    [allTieuBans, members, nhoms, dot.cau_hinh_phan_tu_dong]
  );

  const [dragNhomId, setDragNhomId] = useState<string | null>(null);
  const [dragOverTB, setDragOverTB] = useState<string | null>(null);

  const [showAddTB, setShowAddTB] = useState(false);
  const [tbForm, setTbForm] = useState({
    ten_tieu_ban: "",
    phong: "",
    ngay_bao_ve: "",
    gio_bat_dau: "08:00",
    gio_ket_thuc: "11:30",
  });
  const [addMemberTB, setAddMemberTB] = useState<string | null>(null);
  const [pickGV, setPickGV] = useState("");
  const [pickRole, setPickRole] = useState<VaiTroHD>("thanh_vien");

  const [showAutoGV, setShowAutoGV] = useState(false);
  const [gvTargetSize, setGvTargetSize] = useState(dot.cau_hinh_phan_tu_dong?.so_thanh_vien_moi_tb || 3);
  const [gvKeepExisting, setGvKeepExisting] = useState(true);
  const [gvPool, setGvPool] = useState<string[]>(state.giang_viens.map((g) => g.id));
  const [gvPreview, setGvPreview] = useState<AutoAssignLecturerResult | null>(null);

  const [showAutoGroup, setShowAutoGroup] = useState(false);
  const [avoidGVHD, setAvoidGVHD] = useState(true);
  const [skipExempt, setSkipExempt] = useState(true);
  const [keepGroupAssigned, setKeepGroupAssigned] = useState(false);
  const [groupByKW, setGroupByKW] = useState(false);
  const [groupPreview, setGroupPreview] = useState<AutoAssignGroupResult | null>(null);

  const otherBatches = state.dot_bao_caos.filter((d) => d.id !== dot.id);
  const unassignedNhoms = nhoms.filter((n) => !n.tieu_ban_id);

  const runPreviewGV = () => {
    setGvPreview(
      previewAutoAssignLecturers(allTieuBans, state.giang_viens, members, {
        soThanhVienMoiTB: gvTargetSize,
        giuGVDaGan: gvKeepExisting,
        availableLecturerIds: gvPool,
      })
    );
  };

  const runPreviewGroups = () => {
    setGroupPreview(
      previewAutoAssignGroups(allTieuBans, members, nhoms, luots, {
        tranhGVHDChamNhomMinh: avoidGVHD,
        boQuaNhomChiDacCach: skipExempt,
        giuNhomDaGan: keepGroupAssigned,
        gomTheoTuKhoa: groupByKW,
      })
    );
  };

  const renderGroupCard = (n: (typeof nhoms)[number]) => {
    const memCount = luots.filter((l) => l.nhom_de_tai_id === n.id).length;
    const gv = n.gvhd_id ? gvMap.get(n.gvhd_id) : undefined;
    const hasConflict = conflicts.some((c) => c.nhom_de_tai_id === n.id);
    return (
      <div
        key={n.id}
        draggable={canEdit}
        onDragStart={() => setDragNhomId(n.id)}
        onDragEnd={() => {
          setDragNhomId(null);
          setDragOverTB(null);
        }}
        className={`rounded-lg border bg-white p-2.5 text-xs transition-all ${
          canEdit ? "cursor-grab active:cursor-grabbing hover:border-indigo-300" : ""
        } ${hasConflict ? "border-rose-300 bg-rose-50/40" : "border-slate-200"}`}
      >
        <div className="flex items-start justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            {canEdit && <GripVertical className="h-3.5 w-3.5 text-slate-300 shrink-0" />}
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-800">
              {n.ma_nhom}
            </span>
            <span className="inline-flex items-center gap-0.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
              <Users className="h-2.5 w-2.5" />
              {memCount} SV
            </span>
          </div>
          {n.link_drive_thu_muc && (
            <a
              href={n.link_drive_thu_muc}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-sky-600 hover:text-sky-800"
              title="Mở thư mục Drive báo cáo"
            >
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
        <div className="mt-1.5 line-clamp-2 font-medium text-slate-800 leading-snug">
          {n.ten_de_tai}
        </div>
        <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
          <span className="truncate">GVHD: {formatGVName(gv)}</span>
          {hasConflict && (
            <span className="inline-flex items-center gap-0.5 font-semibold text-rose-600 shrink-0">
              <AlertTriangle className="h-3 w-3" /> Xung đột
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Batch Chair (Trưởng Hội đồng kiêm nhiệm) Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50/40 px-4 py-3 text-xs">
        <div className="flex items-center gap-2 text-violet-900">
          <Crown className="h-4 w-4 text-violet-600 shrink-0" />
          <span className="font-semibold">Trưởng Hội đồng của đợt:</span>
          {perms.isAdmin && !locked ? (
            <select
              value={dot.truong_hoi_dong_id || ""}
              onChange={(e) => setBatchChair(dot.id, e.target.value || undefined)}
              className="rounded-lg border border-violet-200 bg-white px-2.5 py-1 text-xs font-semibold text-violet-900 outline-none focus:border-violet-500"
            >
              <option value="">— Chưa chỉ định —</option>
              {state.giang_viens.map((g) => (
                <option key={g.id} value={g.id}>
                  {formatGVName(g)} ({g.chuc_vu})
                </option>
              ))}
            </select>
          ) : (
            <span className="font-bold">{formatGVName(batchChairGV)}</span>
          )}
        </div>
        <span className="text-[11px] text-violet-700">
          Trưởng Hội đồng có thể kiêm <b>Trưởng tiểu ban</b> hoặc Thành viên của một tiểu ban bên dưới.
        </span>
      </div>

      {/* Action Bar */}
      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setTbForm({
                  ten_tieu_ban: `Tiểu ban ${allTieuBans.length + 1}`,
                  phong: "",
                  ngay_bao_ve: "",
                  gio_bat_dau: "08:00",
                  gio_ket_thuc: "11:30",
                });
                setShowAddTB(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm tiểu ban
            </button>

            <button
              disabled={allTieuBans.length === 0}
              onClick={() => {
                setGvPreview(null);
                setShowAutoGV(true);
                runPreviewGV();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Zap className="h-3.5 w-3.5" />
              Phân tự động GV (Trưởng TB / Thư ký / TV)
            </button>

            <button
              disabled={allTieuBans.length === 0 || nhoms.length === 0}
              onClick={() => {
                setGroupPreview(null);
                setShowAutoGroup(true);
                runPreviewGroups();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
            >
              <Zap className="h-3.5 w-3.5" />
              Phân tự động SV / Nhóm
            </button>
          </div>

          {otherBatches.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <Copy className="h-3.5 w-3.5 text-slate-400" />
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    copyCouncilFromBatch(dot.id, e.target.value);
                    e.target.value = "";
                  }
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
              >
                <option value="">Sao chép HĐ từ đợt cũ...</option>
                {otherBatches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.ten_dot}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Live Conflict Banner */}
      {conflicts.length > 0 && perms.canViewAllSubcommittees && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 space-y-1">
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            Phát hiện {conflicts.length} cảnh báo xung đột hội đồng:
          </div>
          <ul className="list-disc pl-5 space-y-0.5">
            {conflicts.map((c, idx) => (
              <li key={idx}>{c.message}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Kanban Board */}
      <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-start">
        {perms.canViewAllSubcommittees && (
          <div
            onDragOver={(e) => {
              if (!canEdit) return;
              e.preventDefault();
              setDragOverTB("unassigned");
            }}
            onDragLeave={() => setDragOverTB(null)}
            onDrop={(e) => {
              e.preventDefault();
              if (dragNhomId && canEdit) moveNhomToTieuBan(dragNhomId, undefined);
              setDragNhomId(null);
              setDragOverTB(null);
            }}
            className={`rounded-xl border p-3 space-y-2.5 min-h-[260px] transition-colors ${
              dragOverTB === "unassigned"
                ? "border-indigo-400 bg-indigo-50/40"
                : "border-dashed border-slate-300 bg-slate-50/70"
            }`}
          >
            <div className="px-1">
              <h4 className="text-xs font-semibold text-slate-700">Kho Nhóm chưa gán</h4>
              <p className="text-[11px] text-slate-500">
                {unassignedNhoms.length} nhóm · Kéo thẻ sang tiểu ban
              </p>
            </div>
            <div className="space-y-2">
              {unassignedNhoms.map(renderGroupCard)}
              {unassignedNhoms.length === 0 && (
                <div className="rounded-lg border border-dashed border-slate-200 bg-white/60 p-4 text-center text-[11px] text-slate-400">
                  Tất cả nhóm đã được gán tiểu ban.
                </div>
              )}
            </div>
          </div>
        )}

        {tieuBans.map((tb) => {
          const tbMembers = members
            .filter((m) => m.tieu_ban_id === tb.id)
            .sort((a, b) => {
              const rank = { truong_tieu_ban: 1, thu_ky: 2, thanh_vien: 3, phan_bien: 4 };
              return rank[a.vai_tro] - rank[b.vai_tro];
            });
          const tbNhoms = nhoms.filter((n) => n.tieu_ban_id === tb.id);
          const tbStudentCount = luots.filter((l) =>
            tbNhoms.some((n) => n.id === l.nhom_de_tai_id)
          ).length;

          return (
            <div
              key={tb.id}
              onDragOver={(e) => {
                if (!canEdit) return;
                e.preventDefault();
                setDragOverTB(tb.id);
              }}
              onDragLeave={() => setDragOverTB(null)}
              onDrop={(e) => {
                e.preventDefault();
                if (dragNhomId && canEdit) moveNhomToTieuBan(dragNhomId, tb.id);
                setDragNhomId(null);
                setDragOverTB(null);
              }}
              className={`rounded-xl border p-3 space-y-3 min-h-[260px] transition-colors ${
                dragOverTB === tb.id
                  ? "border-indigo-400 bg-indigo-50/40"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">{tb.ten_tieu_ban}</h4>
                  <p className="text-[11px] text-slate-500">
                    {tb.phong || "Chưa rõ phòng"} · {tb.ngay_bao_ve || "—"} · {tb.gio_bat_dau || ""}–{tb.gio_ket_thuc || ""}
                  </p>
                </div>
                {canEdit && (
                  <button
                    onClick={() => {
                      if (
                        window.confirm(
                          `Xóa ${tb.ten_tieu_ban}? Các nhóm đang gán sẽ được trả về kho chưa gán.`
                        )
                      ) {
                        deleteTieuBan(tb.id);
                      }
                    }}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Xóa tiểu ban"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Council Members */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Thành viên HĐ ({tbMembers.length})
                  </span>
                  {canEdit && (
                    <button
                      onClick={() => {
                        setAddMemberTB(tb.id);
                        setPickGV(state.giang_viens[0]?.id || "");
                        setPickRole("thanh_vien");
                      }}
                      className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-indigo-600 hover:underline"
                    >
                      <UserPlus className="h-3 w-3" /> Thêm GV
                    </button>
                  )}
                </div>
                {tbMembers.length === 0 ? (
                  <div className="rounded-lg bg-amber-50/70 px-2.5 py-2 text-[11px] text-amber-700 border border-amber-200/70">
                    Chưa có giảng viên — bấm <b>Phân tự động GV</b>.
                  </div>
                ) : (
                  <div className="space-y-1">
                    {tbMembers.map((m) => {
                      const isAlsoBatchChair = dot.truong_hoi_dong_id === m.giang_vien_id;
                      return (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-1 rounded-lg border border-slate-100 bg-slate-50/70 px-2 py-1 text-[11px]"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 truncate font-medium text-slate-800">
                              <span className="truncate">
                                {m.snapshot_hoc_vi ? `${m.snapshot_hoc_vi}. ` : ""}
                                {m.snapshot_ho_ten}
                              </span>
                              {isAlsoBatchChair && (
                                <span
                                  title="Kiêm Trưởng Hội đồng đợt này"
                                  className="inline-flex items-center gap-0.5 rounded bg-violet-100 px-1 py-0 text-[9px] font-bold text-violet-700 shrink-0"
                                >
                                  <Crown className="h-2.5 w-2.5" /> HĐ
                                </span>
                              )}
                            </div>
                            <select
                              disabled={!canEdit}
                              value={m.vai_tro}
                              onChange={(e) =>
                                updateCouncilMemberRole(m.id, e.target.value as VaiTroHD)
                              }
                              className={`mt-0.5 rounded px-1 py-0.5 text-[10px] font-semibold outline-none disabled:opacity-90 ${
                                m.vai_tro === "truong_tieu_ban"
                                  ? "bg-indigo-100 text-indigo-700"
                                  : m.vai_tro === "thu_ky"
                                  ? "bg-sky-100 text-sky-700"
                                  : "bg-slate-200/70 text-slate-700"
                              }`}
                            >
                              <option value="truong_tieu_ban">{VAI_TRO_HD_LABEL.truong_tieu_ban}</option>
                              <option value="thu_ky">{VAI_TRO_HD_LABEL.thu_ky}</option>
                              <option value="thanh_vien">{VAI_TRO_HD_LABEL.thanh_vien}</option>
                              <option value="phan_bien">{VAI_TRO_HD_LABEL.phan_bien}</option>
                            </select>
                          </div>
                          {canEdit && (
                            <button
                              onClick={() => removeCouncilMember(m.id)}
                              className="rounded p-0.5 text-slate-400 hover:text-rose-600"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Assigned Groups */}
              <div className="space-y-2 border-t border-slate-100 pt-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Đề tài ({tbNhoms.length} nhóm · {tbStudentCount} SV)
                </div>
                <div className="space-y-2">{tbNhoms.map(renderGroupCard)}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: Auto-Assign Lecturers */}
      {showAutoGV && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Phân tự động Giảng viên về Tiểu ban
                </h3>
                <p className="text-xs text-slate-500">
                  Tự xếp đủ <b>Trưởng tiểu ban</b>, <b>Thư ký</b>, <b>Thành viên</b> — tránh trùng khung giờ & cân bằng tải.
                </p>
              </div>
              <button onClick={() => setShowAutoGV(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-3 border border-slate-200">
                <label className="flex items-center gap-2 font-medium text-slate-700">
                  Số thành viên / tiểu ban:
                  <select
                    value={gvTargetSize}
                    onChange={(e) => setGvTargetSize(Number(e.target.value))}
                    className="rounded border border-slate-200 bg-white px-2 py-1"
                  >
                    <option value={3}>3 (1 Trưởng TB, 1 Thư ký, 1 TV)</option>
                    <option value={5}>5 (1 Trưởng TB, 1 Thư ký, 3 TV)</option>
                  </select>
                </label>
                <label className="flex items-center gap-1.5 text-slate-700">
                  <input
                    type="checkbox"
                    checked={gvKeepExisting}
                    onChange={(e) => setGvKeepExisting(e.target.checked)}
                  />
                  Giữ nguyên GV đã gán sẵn
                </label>
                <button
                  onClick={runPreviewGV}
                  className="ml-auto rounded-lg bg-slate-900 px-3 py-1 font-semibold text-white hover:bg-slate-800"
                >
                  Chạy thử lại
                </button>
              </div>

              <div>
                <div className="font-semibold text-slate-700 mb-1.5">
                  Giảng viên khả dụng đợt này ({gvPool.length}/{state.giang_viens.length}):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {state.giang_viens.map((gv) => {
                    const active = gvPool.includes(gv.id);
                    return (
                      <button
                        key={gv.id}
                        onClick={() =>
                          setGvPool((prev) =>
                            active ? prev.filter((x) => x !== gv.id) : [...prev, gv.id]
                          )
                        }
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                            : "border-slate-200 bg-white text-slate-400 line-through"
                        }`}
                      >
                        {gv.hoc_vi ? `${gv.hoc_vi}. ` : ""}
                        {gv.ho_ten}
                        {gv.co_the_lam_truong_tb ? " ★" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>

              {gvPreview && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {gvPreview.proposals.map((prop) => (
                    <div key={prop.tieu_ban_id} className="rounded-xl border border-slate-200 p-3 space-y-1.5">
                      <div className="font-semibold text-slate-900">{prop.ten_tieu_ban}</div>
                      {prop.members.map((m) => (
                        <div key={m.giang_vien_id} className="flex items-center justify-between">
                          <span>{formatGVName(gvMap.get(m.giang_vien_id))}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              m.vai_tro === "truong_tieu_ban"
                                ? "bg-indigo-100 text-indigo-700"
                                : m.vai_tro === "thu_ky"
                                ? "bg-sky-100 text-sky-700"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {VAI_TRO_HD_LABEL[m.vai_tro]}
                          </span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                onClick={() => setShowAutoGV(false)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                Đóng
              </button>
              <button
                disabled={!gvPreview}
                onClick={() => {
                  if (gvPreview) {
                    applyAutoAssignLecturers(dot.id, gvPreview.proposals);
                    setShowAutoGV(false);
                  }
                }}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Áp dụng kết quả phân GV
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Auto-Assign Groups */}
      {showAutoGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Phân tự động Nhóm / Sinh viên về Tiểu ban
                </h3>
                <p className="text-xs text-slate-500">
                  Phân theo đơn vị <b>nhom_de_tai</b> — tuyệt đối không tách rời SV cùng nhóm.
                </p>
              </div>
              <button onClick={() => setShowAutoGroup(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-3 border border-slate-200">
                <label className="flex items-center gap-1.5 text-slate-700">
                  <input type="checkbox" checked={avoidGVHD} onChange={(e) => setAvoidGVHD(e.target.checked)} />
                  Tránh GVHD chấm nhóm mình
                </label>
                <label className="flex items-center gap-1.5 text-slate-700">
                  <input type="checkbox" checked={skipExempt} onChange={(e) => setSkipExempt(e.target.checked)} />
                  Bỏ qua nhóm chỉ đặc cách
                </label>
                <label className="flex items-center gap-1.5 text-slate-700">
                  <input type="checkbox" checked={keepGroupAssigned} onChange={(e) => setKeepGroupAssigned(e.target.checked)} />
                  Giữ nhóm đã gán
                </label>
                <label className="flex items-center gap-1.5 text-slate-700">
                  <input type="checkbox" checked={groupByKW} onChange={(e) => setGroupByKW(e.target.checked)} />
                  Gom theo từ khóa
                </label>
                <button
                  onClick={runPreviewGroups}
                  className="ml-auto rounded-lg bg-slate-900 px-3 py-1 font-semibold text-white hover:bg-slate-800"
                >
                  Chạy thử lại
                </button>
              </div>

              {groupPreview && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {groupPreview.tbSummary.map((s) => (
                      <div key={s.tieu_ban_id} className="rounded-xl border border-slate-200 bg-white p-3">
                        <div className="font-semibold text-slate-900">{s.ten_tieu_ban}</div>
                        <div className="mt-1 text-slate-600 tabular-nums">
                          <b>{s.groupCount}</b> nhóm · <b>{s.studentCount}</b> SV
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-semibold uppercase text-slate-500">
                          <th className="px-3 py-2">Nhóm</th>
                          <th className="px-3 py-2">Đề tài</th>
                          <th className="px-2 py-2">Số SV</th>
                          <th className="px-3 py-2">Tiểu ban đề xuất</th>
                          <th className="px-3 py-2">Ghi chú</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {groupPreview.assignments.map((a) => (
                          <tr key={a.nhom_de_tai_id} className={a.conflict ? "bg-rose-50/50" : ""}>
                            <td className="px-3 py-2 font-mono font-semibold">{a.ma_nhom}</td>
                            <td className="px-3 py-2 max-w-[260px] truncate">{a.ten_de_tai}</td>
                            <td className="px-2 py-2 tabular-nums">{a.member_count}</td>
                            <td className="px-3 py-2 font-semibold text-violet-700">{a.tieu_ban_name}</td>
                            <td className="px-3 py-2 text-slate-500">{a.reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                onClick={() => setShowAutoGroup(false)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                Đóng
              </button>
              <button
                disabled={!groupPreview || groupPreview.assignments.length === 0}
                onClick={() => {
                  if (groupPreview) {
                    applyAutoAssignGroups(dot.id, groupPreview.assignments);
                    setShowAutoGroup(false);
                  }
                }}
                className="rounded-lg bg-violet-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
              >
                Áp dụng phân nhóm vào Tiểu ban
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add TB Modal */}
      {showAddTB && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h3 className="text-base font-semibold text-slate-900">Thêm Tiểu ban</h3>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Tên tiểu ban</label>
              <input
                value={tbForm.ten_tieu_ban}
                onChange={(e) => setTbForm({ ...tbForm, ten_tieu_ban: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Phòng</label>
                <input
                  value={tbForm.phong}
                  onChange={(e) => setTbForm({ ...tbForm, phong: e.target.value })}
                  placeholder="P.B302"
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Ngày bảo vệ</label>
                <input
                  type="date"
                  value={tbForm.ngay_bao_ve}
                  onChange={(e) => setTbForm({ ...tbForm, ngay_bao_ve: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Giờ bắt đầu</label>
                <input
                  type="time"
                  value={tbForm.gio_bat_dau}
                  onChange={(e) => setTbForm({ ...tbForm, gio_bat_dau: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Giờ kết thúc</label>
                <input
                  type="time"
                  value={tbForm.gio_ket_thuc}
                  onChange={(e) => setTbForm({ ...tbForm, gio_ket_thuc: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowAddTB(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold">
                Hủy
              </button>
              <button
                onClick={() => {
                  if (!tbForm.ten_tieu_ban.trim()) return;
                  addTieuBan(dot.id, tbForm);
                  setShowAddTB(false);
                }}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 font-semibold text-white"
              >
                Thêm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Member Modal */}
      {addMemberTB && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-3 text-xs">
            <h3 className="text-base font-semibold text-slate-900">Thêm Giảng viên vào Tiểu ban</h3>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Giảng viên</label>
              <select
                value={pickGV}
                onChange={(e) => setPickGV(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
              >
                {state.giang_viens.map((g) => (
                  <option key={g.id} value={g.id}>
                    {formatGVName(g)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Vai trò</label>
              <select
                value={pickRole}
                onChange={(e) => setPickRole(e.target.value as VaiTroHD)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
              >
                <option value="truong_tieu_ban">{VAI_TRO_HD_LABEL.truong_tieu_ban}</option>
                <option value="thu_ky">{VAI_TRO_HD_LABEL.thu_ky}</option>
                <option value="thanh_vien">{VAI_TRO_HD_LABEL.thanh_vien}</option>
                <option value="phan_bien">{VAI_TRO_HD_LABEL.phan_bien}</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setAddMemberTB(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold">
                Hủy
              </button>
              <button
                onClick={() => {
                  addCouncilMember(addMemberTB, pickGV, pickRole);
                  setAddMemberTB(null);
                }}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 font-semibold text-white"
              >
                Thêm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
