"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FolderOpen,
  Pencil,
  Plus,
  Trash2,
  Upload,
  User,
  Users,
  X,
} from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { DotBaoCao, formatGVName } from "@/types";
import { BatchPermissionResult } from "@/lib/permissions";
import {
  ParsedImportResult,
  downloadAssignmentTemplateXlsx,
  parseAssignmentExcel,
} from "@/lib/excelIO";

export function Step1ListImport({
  dot,
  perms,
}: {
  dot: DotBaoCao;
  perms: BatchPermissionResult;
}) {
  const {
    state,
    openStudentTimeline,
    updateNhom,
    deleteNhom,
    reassignStudentNhom,
    removeLuotFromBatch,
    updateBatch,
    commitExcelImport,
    createGroupWithStudents,
    pushToast,
  } = useAppStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canEdit = dot.trang_thai !== "da_khoa" && perms.canManageBatch;

  const [importPreview, setImportPreview] = useState<ParsedImportResult | null>(null);
  const [editingDriveId, setEditingDriveId] = useState<string | null>(null);
  const [driveDraft, setDriveDraft] = useState("");
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);

  // Add group/student modal state
  const [newMaNhom, setNewMaNhom] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newGVHD, setNewGVHD] = useState("");
  const [newDrive, setNewDrive] = useState("");
  const [selectedMSSVs, setSelectedMSSVs] = useState<string[]>([]);

  const allNhoms = state.nhom_de_tais.filter((n) => n.dot_id === dot.id);
  const nhoms =
    perms.visibleTieuBanIds === "all"
      ? allNhoms
      : allNhoms.filter((n) => n.tieu_ban_id && perms.visibleTieuBanIds !== "all" && perms.visibleTieuBanIds.has(n.tieu_ban_id));

  const luots = state.luot_bao_caos.filter((l) => l.dot_id === dot.id);
  const svMap = new Map(state.sinh_viens.map((s) => [s.mssv, s]));
  const gvMap = new Map(state.giang_viens.map((g) => [g.id, g]));
  const inBatchMSSVs = new Set(luots.map((l) => l.sinh_vien_mssv));

  const driveCount = nhoms.filter((n) => (n.link_drive_thu_muc || "").trim() !== "").length;
  const drivePct = nhoms.length > 0 ? Math.round((driveCount / nhoms.length) * 100) : 0;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await parseAssignmentExcel(
        file,
        state.sinh_viens,
        state.giang_viens,
        state.don_vi_thuc_taps,
        luots,
        dot,
        state.dot_bao_caos,
        state.luot_bao_caos,
        state.diem_thanh_vien_hds,
        state.cai_dat
      );
      setImportPreview(res);
    } catch {
      pushToast("Không đọc được file Excel. Hãy dùng đúng mẫu tải xuống.", "error");
    } finally {
      e.target.value = "";
    }
  };

  const handleSaveNewGroup = () => {
    if (selectedMSSVs.length === 0 || !newTitle.trim()) {
      pushToast("Vui lòng nhập tên đề tài và chọn ít nhất 1 sinh viên.", "warning");
      return;
    }
    const isGroup = selectedMSSVs.length > 1 || Boolean(newMaNhom.trim());
    const code =
      newMaNhom.trim() ||
      (selectedMSSVs.length === 1 ? `CN-${selectedMSSVs[0]}` : `N${allNhoms.length + 1}`);
    createGroupWithStudents(dot.id, {
      ma_nhom: code,
      hinh_thuc: isGroup && selectedMSSVs.length > 1 ? "nhom" : "ca_nhan",
      ten_de_tai: newTitle.trim(),
      gvhd_id: newGVHD || undefined,
      link_drive_thu_muc: newDrive.trim() || undefined,
      mssvs: selectedMSSVs,
    });
    setShowAddModal(false);
    setNewMaNhom("");
    setNewTitle("");
    setNewGVHD("");
    setNewDrive("");
    setSelectedMSSVs([]);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <>
              <button
                onClick={() => downloadAssignmentTemplateXlsx(state.giang_viens, dot.ten_dot)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                Tải mẫu Excel
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload mẫu tự gán
              </button>

              <button
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm nhóm / SV
              </button>
            </>
          )}
          {!canEdit && (
            <span className="text-xs text-slate-500">
              {dot.trang_thai === "da_khoa"
                ? "Đợt đã khóa (chỉ đọc)."
                : "Chế độ xem đề tài & tài liệu Drive của tiểu ban bạn."}
            </span>
          )}
        </div>

        {/* Batch Drive Folder */}
        <div className="flex items-center gap-2 text-xs">
          <FolderOpen className="h-4 w-4 text-sky-600 shrink-0" />
          <input
            disabled={!canEdit}
            value={dot.link_drive_dot || ""}
            onChange={(e) => updateBatch(dot.id, { link_drive_dot: e.target.value })}
            placeholder="Link Drive chung của đợt..."
            className="w-56 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs outline-none focus:border-sky-500 focus:bg-white disabled:opacity-60"
          />
          {dot.link_drive_dot && (
            <a
              href={dot.link_drive_dot}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg bg-sky-50 border border-sky-200 p-1 text-sky-700 hover:bg-sky-100"
              title="Mở thư mục Drive chung"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* Drive Coverage Progress */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <span className="text-xs font-medium text-slate-600">
          Hiển thị: <b className="text-slate-900 tabular-nums">{nhoms.length}</b> nhóm/đề tài ·{" "}
          <b className="text-slate-900 tabular-nums">
            {luots.filter((l) => nhoms.some((n) => n.id === l.nhom_de_tai_id)).length}
          </b>{" "}
          sinh viên
        </span>
        <div className="flex items-center gap-3 min-w-[260px]">
          <span className="text-xs text-slate-500 whitespace-nowrap">
            Nộp Drive đọc trước:{" "}
            <b className="tabular-nums text-slate-800">
              {driveCount}/{nhoms.length}
            </b>{" "}
            nhóm
          </span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all ${
                drivePct === 100 ? "bg-emerald-500" : "bg-sky-500"
              }`}
              style={{ width: `${drivePct}%` }}
            />
          </div>
          <span className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
            {drivePct}%
          </span>
        </div>
      </div>

      {/* Grouped Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3 w-24">Nhóm</th>
              <th className="px-3 py-3 w-28">Hình thức</th>
              <th className="px-4 py-3">Tên đề tài & Thành viên</th>
              <th className="px-4 py-3 w-48">GVHD</th>
              <th className="px-4 py-3 w-52">Thư mục Drive báo cáo</th>
              {canEdit && <th className="px-3 py-3 w-12"></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {nhoms.length === 0 ? (
              <tr>
                <td colSpan={canEdit ? 6 : 5} className="px-4 py-10 text-center text-sm text-slate-500">
                  Không có nhóm/đề tài nào trong phạm vi hiển thị.
                </td>
              </tr>
            ) : (
              nhoms.map((n) => {
                const mems = luots.filter((l) => l.nhom_de_tai_id === n.id);
                const gv = n.gvhd_id ? gvMap.get(n.gvhd_id) : undefined;
                const hasDrive = Boolean(n.link_drive_thu_muc?.trim());
                return (
                  <tr key={n.id} className="align-top hover:bg-slate-50/50">
                    <td className="px-4 py-3">
                      <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                        {n.ma_nhom}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      {n.hinh_thuc === "nhom" || mems.length > 1 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                          <Users className="h-3 w-3" />
                          Nhóm ({mems.length})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          <User className="h-3 w-3" />
                          Cá nhân
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 space-y-2">
                      {editingTitleId === n.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            autoFocus
                            value={titleDraft}
                            onChange={(e) => setTitleDraft(e.target.value)}
                            className="flex-1 rounded border border-indigo-300 px-2 py-1 text-xs outline-none"
                          />
                          <button
                            onClick={() => {
                              if (titleDraft.trim()) updateNhom(n.id, { ten_de_tai: titleDraft.trim() });
                              setEditingTitleId(null);
                            }}
                            className="rounded bg-indigo-600 px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            Lưu
                          </button>
                          <button
                            onClick={() => setEditingTitleId(null)}
                            className="rounded border border-slate-200 px-2 py-1 text-[11px]"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-start gap-1.5">
                          <span className="font-medium text-slate-900 leading-snug">{n.ten_de_tai}</span>
                          {canEdit && (
                            <button
                              onClick={() => {
                                setEditingTitleId(n.id);
                                setTitleDraft(n.ten_de_tai);
                              }}
                              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-700 shrink-0"
                              title="Sửa tên đề tài"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5">
                        {mems.map((l) => {
                          const sv = svMap.get(l.sinh_vien_mssv);
                          return (
                            <div
                              key={l.id}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-700"
                            >
                              <button
                                onClick={() => openStudentTimeline(l.sinh_vien_mssv)}
                                className="inline-flex items-center gap-1 hover:text-indigo-700"
                              >
                                <span className="font-mono text-[11px] text-indigo-600">
                                  {l.sinh_vien_mssv}
                                </span>
                                <span>{sv ? `${sv.ho_dem} ${sv.ten}` : ""}</span>
                              </button>
                              {l.lan_thu > 1 && (
                                <span className="rounded bg-amber-100 px-1 text-[10px] font-semibold text-amber-800">
                                  L{l.lan_thu}
                                </span>
                              )}
                              {canEdit && (
                                <>
                                  <select
                                    title="Chuyển SV sang nhóm khác hoặc tách cá nhân"
                                    value=""
                                    onChange={(e) => {
                                      if (!e.target.value) return;
                                      reassignStudentNhom(l.id, e.target.value);
                                    }}
                                    className="ml-1 rounded border border-slate-200 bg-slate-50 px-1 py-0 text-[10px] text-slate-500 outline-none"
                                  >
                                    <option value="">⇄</option>
                                    {mems.length > 1 && (
                                      <option value="split_new">Tách thành cá nhân</option>
                                    )}
                                    {allNhoms
                                      .filter((x) => x.id !== n.id)
                                      .map((x) => (
                                        <option key={x.id} value={x.id}>
                                          Gộp vào {x.ma_nhom}
                                        </option>
                                      ))}
                                  </select>
                                  <button
                                    onClick={() => {
                                      if (window.confirm(`Gỡ sinh viên ${l.sinh_vien_mssv} khỏi đợt này?`)) {
                                        removeLuotFromBatch(l.id);
                                      }
                                    }}
                                    className="ml-0.5 text-slate-300 hover:text-rose-600"
                                    title="Gỡ SV khỏi đợt"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {canEdit ? (
                        <select
                          value={n.gvhd_id || ""}
                          onChange={(e) => updateNhom(n.id, { gvhd_id: e.target.value || undefined })}
                          className="w-full min-w-[155px] whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs outline-none focus:border-indigo-500"
                        >
                          <option value="">— Chưa gán GVHD —</option>
                          {state.giang_viens.map((g) => (
                            <option key={g.id} value={g.id}>
                              {formatGVName(g)}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="font-medium text-slate-800">{formatGVName(gv)}</div>
                      )}
                      {gv && <div className="mt-1 text-[10px] text-slate-400">{gv.don_vi}</div>}
                    </td>
                    <td className="px-4 py-3">
                      {editingDriveId === n.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            autoFocus
                            value={driveDraft}
                            onChange={(e) => setDriveDraft(e.target.value)}
                            placeholder="https://drive.google.com/..."
                            className="w-full rounded border border-sky-300 px-2 py-1 text-xs outline-none"
                          />
                          <button
                            onClick={() => {
                              updateNhom(n.id, { link_drive_thu_muc: driveDraft.trim() });
                              setEditingDriveId(null);
                            }}
                            className="rounded bg-sky-600 px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            Lưu
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          {hasDrive ? (
                            <a
                              href={n.link_drive_thu_muc}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700 hover:bg-sky-100"
                            >
                              <FolderOpen className="h-3.5 w-3.5" />
                              Mở Drive
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700">
                              <AlertTriangle className="h-3 w-3" />
                              Thiếu link
                            </span>
                          )}
                          {canEdit && (
                            <button
                              onClick={() => {
                                setEditingDriveId(n.id);
                                setDriveDraft(n.link_drive_thu_muc || "");
                              }}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              title="Chỉnh sửa link Drive"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    {canEdit && (
                      <td className="px-3 py-3 text-right">
                        <button
                          onClick={() => {
                            if (
                              window.confirm(
                                `Xóa nhóm ${n.ma_nhom} (${mems.length} SV) và toàn bộ điểm liên quan khỏi đợt này?`
                              )
                            ) {
                              deleteNhom(n.id);
                            }
                          }}
                          className="rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-600"
                          title="Xóa nhóm"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Excel Import Diff Preview Modal */}
      {importPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[85vh] w-full max-w-4xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Xem trước kết quả phân tích file mẫu Excel
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Phát hiện <b>{importPreview.groupCount}</b> nhóm ·{" "}
                  <b>{importPreview.individualCount}</b> cá nhân ·{" "}
                  <span className="text-rose-600 font-medium">{importPreview.errorCount} lỗi</span> ·{" "}
                  <span className="text-amber-600 font-medium">{importPreview.warningCount} cảnh báo</span>
                </p>
              </div>
              <button
                onClick={() => setImportPreview(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase text-slate-500">
                    <th className="px-2 py-2">Dòng</th>
                    <th className="px-2 py-2">Nhóm</th>
                    <th className="px-2 py-2">MSSV / Tên</th>
                    <th className="px-2 py-2">Đề tài</th>
                    <th className="px-2 py-2">GVHD khớp</th>
                    <th className="px-2 py-2">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {importPreview.rows.map((r) => (
                    <tr
                      key={r.rowNumber}
                      className={r.errors.length ? "bg-rose-50/60" : r.warnings.length ? "bg-amber-50/40" : ""}
                    >
                      <td className="px-2 py-2 font-mono">{r.rowNumber}</td>
                      <td className="px-2 py-2 font-mono font-semibold">{r.ma_nhom_resolved}</td>
                      <td className="px-2 py-2">
                        <div className="font-mono text-indigo-700">{r.mssv}</div>
                        <div className="text-slate-600">{r.ho_ten}</div>
                      </td>
                      <td className="px-2 py-2 max-w-[220px] truncate">{r.ten_de_tai}</td>
                      <td className="px-2 py-2">
                        <select
                          value={r.gvhd_id || ""}
                          onChange={(e) => {
                            const val = e.target.value || undefined;
                            setImportPreview((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    rows: prev.rows.map((x) =>
                                      x.rowNumber === r.rowNumber ? { ...x, gvhd_id: val } : x
                                    ),
                                  }
                                : null
                            );
                          }}
                          className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px]"
                        >
                          <option value="">— Chưa khớp —</option>
                          {state.giang_viens.map((g) => (
                            <option key={g.id} value={g.id}>
                              {formatGVName(g)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-2">
                        {r.errors.length > 0 ? (
                          <span className="text-rose-700 font-medium">{r.errors.join("; ")}</span>
                        ) : r.warnings.length > 0 ? (
                          <span className="text-amber-700">{r.warnings.join("; ")}</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Hợp lệ
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3 bg-slate-50">
              <button
                onClick={() => setImportPreview(null)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                Hủy
              </button>
              <button
                onClick={() => {
                  commitExcelImport(dot.id, importPreview.rows);
                  setImportPreview(null);
                }}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Xác nhận Import ({importPreview.rows.filter((r) => r.errors.length === 0).length} dòng hợp lệ)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Group Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">Thêm Nhóm / Đề tài mới</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Mã nhóm (để trống = tự sinh)</label>
                  <input
                    value={newMaNhom}
                    onChange={(e) => setNewMaNhom(e.target.value)}
                    placeholder="VD: N12"
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">GVHD</label>
                  <select
                    value={newGVHD}
                    onChange={(e) => setNewGVHD(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 outline-none focus:border-indigo-500"
                  >
                    <option value="">— Chọn GVHD —</option>
                    {state.giang_viens.map((g) => (
                      <option key={g.id} value={g.id}>
                        {formatGVName(g)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Tên đề tài *</label>
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Nhập tên đề tài..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Link thư mục Google Drive báo cáo</label>
                <input
                  value={newDrive}
                  onChange={(e) => setNewDrive(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">
                  Chọn sinh viên ({selectedMSSVs.length} đã chọn)
                </label>
                <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                  {state.sinh_viens
                    .filter((s) => !inBatchMSSVs.has(s.mssv))
                    .map((s) => {
                      const checked = selectedMSSVs.includes(s.mssv);
                      return (
                        <label
                          key={s.mssv}
                          className={`flex cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-slate-50 ${
                            checked ? "bg-indigo-50/70" : ""
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setSelectedMSSVs((prev) =>
                                  e.target.checked
                                    ? [...prev, s.mssv]
                                    : prev.filter((x) => x !== s.mssv)
                                )
                              }
                            />
                            <span className="font-mono text-indigo-700">{s.mssv}</span>
                            <span>
                              {s.ho_dem} {s.ten}
                            </span>
                          </span>
                          <span className="text-slate-400">{s.lop}</span>
                        </label>
                      );
                    })}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                onClick={() => setShowAddModal(false)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                Hủy
              </button>
              <button
                onClick={handleSaveNewGroup}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Lưu nhóm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
