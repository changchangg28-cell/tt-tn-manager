"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardEdit,
  Crown,
  FolderOpen,
  Lock,
  Radio,
  Settings2,
  ShieldAlert,
} from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { computeBatchProgress } from "@/lib/scoring";
import { resolveBatchPermissions } from "@/lib/permissions";
import { TRANG_THAI_DOT_LABEL, formatGVName } from "@/types";
import { Step1ListImport } from "@/components/batch/Step1ListImport";
import { Step2Subcommittees } from "@/components/batch/Step2Subcommittees";
import { Step3Grading } from "@/components/batch/Step3Grading";
import { Step4Exemption } from "@/components/batch/Step4Exemption";
import { Step5Documents } from "@/components/batch/Step5Documents";
import { Step6Lock } from "@/components/batch/Step6Lock";
import { LecturerSimpleWorkspace } from "@/components/batch/LecturerSimpleWorkspace";

function BatchWorkspaceInner() {
  const searchParams = useSearchParams();
  const batchId = searchParams.get("id") || "";
  const { state, currentUser } = useAppStore();

  const [managerMode, setManagerMode] = useState<"manage" | "grade">("manage");
  const [step, setStep] = useState<number>(1);
  const [step3Tab, setStep3Tab] = useState<"grading" | "exemption">("grading");
  const [step4Tab, setStep4Tab] = useState<"documents" | "lock">("documents");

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

  const progress = useMemo(() => {
    if (!dot) return null;
    return computeBatchProgress(
      dot,
      state.nhom_de_tais,
      state.luot_bao_caos,
      state.tieu_bans,
      state.thanh_vien_hds,
      state.diem_thanh_vien_hds,
      state.cai_dat
    );
  }, [dot, state]);

  useEffect(() => {
    if (!perms.canManageBatch || perms.myCouncilEntries.length === 0) {
      setManagerMode("manage");
    }
  }, [perms.canManageBatch, perms.myCouncilEntries.length]);

  useEffect(() => {
    if (!perms.canLockBatch && !perms.canUnlockBatch && step4Tab === "lock") {
      setStep4Tab("documents");
    }
  }, [perms.canLockBatch, perms.canUnlockBatch, step4Tab]);

  if (!dot || !progress) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-3">
        <div className="text-sm text-slate-600">Không tìm thấy đợt báo cáo.</div>
        <Link href="/batches" className="text-xs font-semibold text-indigo-600 hover:underline">
          ← Quay lại danh sách đợt
        </Link>
      </div>
    );
  }

  if (!perms.hasAnyBatchAccess) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-amber-200 bg-amber-50 p-8 text-center space-y-3">
        <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
        <h1 className="text-base font-bold text-slate-900">Không có quyền truy cập đợt này</h1>
        <p className="text-xs text-slate-600">
          Tài khoản hiện tại không phải là Admin, Trưởng Hội đồng hay thành viên tiểu ban của{" "}
          <b>{dot.ten_dot}</b>. Vui lòng chuyển sang tài khoản phù hợp ở thanh menu bên trái.
        </p>
        <Link
          href="/batches"
          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Quay lại danh sách đợt
        </Link>
      </div>
    );
  }

  const chairGV = dot.truong_hoi_dong_id
    ? state.giang_viens.find((g) => g.id === dot.truong_hoi_dong_id)
    : undefined;

  if (!perms.canManageBatch) {
    return (
      <div className="space-y-5">
        <div className="space-y-1.5">
          <Link
            href="/batches"
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Đợt chấm của tôi
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">{dot.ten_dot}</h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold inline-flex items-center gap-1 ${
                dot.trang_thai === "da_khoa"
                  ? "bg-slate-900 text-white"
                  : dot.trang_thai === "hoan_tat"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-amber-50 text-amber-700 border border-amber-200"
              }`}
            >
              {dot.trang_thai === "da_khoa" && <Lock className="h-3 w-3" />}
              {TRANG_THAI_DOT_LABEL[dot.trang_thai]}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {perms.roleBadges.map((badge, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700"
              >
                {badge}
              </span>
            ))}
          </div>
        </div>

        <LecturerSimpleWorkspace dot={dot} perms={perms} />
      </div>
    );
  }

  const canShowLockSubTab = perms.canLockBatch || perms.canUnlockBatch;
  const steps = [
    { num: 1, title: "Danh sách & Nhóm", ok: progress.b1_ok },
    { num: 2, title: "Phân Tiểu ban", ok: progress.b2_ok },
    { num: 3, title: "Chấm điểm", ok: progress.b3_ok && progress.b4_ok },
    { num: 4, title: "Xuất file & Khóa đợt", ok: progress.b5_ok && progress.b6_ok },
  ];

  const isDualRole = perms.myCouncilEntries.length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            href="/batches"
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Danh sách đợt
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">{dot.ten_dot}</h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold inline-flex items-center gap-1 ${
                dot.trang_thai === "da_khoa"
                  ? "bg-slate-900 text-white"
                  : dot.trang_thai === "hoan_tat"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-amber-50 text-amber-700 border border-amber-200"
              }`}
            >
              {dot.trang_thai === "da_khoa" && <Lock className="h-3 w-3" />}
              {TRANG_THAI_DOT_LABEL[dot.trang_thai]}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {perms.roleBadges.map((badge, idx) => (
              <span
                key={idx}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                  badge.includes("Admin")
                    ? "border-slate-300 bg-slate-900 text-white"
                    : badge.includes("Trưởng Hội đồng")
                    ? "border-amber-300 bg-amber-50 text-amber-800"
                    : "border-indigo-200 bg-indigo-50 text-indigo-700"
                }`}
              >
                {badge.includes("Trưởng Hội đồng") && <Crown className="h-3 w-3" />}
                {badge}
              </span>
            ))}
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            {dot.hoc_phan === "TN" ? "Tốt nghiệp" : "Thực tập"} · Mã môn {dot.ma_mon} ·{" "}
            {progress.so_nhom} nhóm/đề tài · {progress.tong_sv} SV · Trọng số GVHD{" "}
            {dot.trong_so_gvhd}% / HĐ {dot.trong_so_hd}%
            {chairGV && (
              <>
                {" "}· Trưởng HĐ: <b className="text-slate-700">{formatGVName(chairGV)}</b>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/batch/review?id=${dot.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Tài liệu Drive ({progress.so_nhom_co_drive}/{progress.so_nhom})
          </Link>
          <Link
            href={`/batch/live?id=${dot.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Radio className="h-3.5 w-3.5 text-rose-500" />
            Phòng bảo vệ
          </Link>
        </div>
      </div>

      {isDualRole && (
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs shadow-sm">
          <button
            onClick={() => setManagerMode("manage")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold transition-colors ${
              managerMode === "manage"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" />
            Quản lý đợt (4 bước)
          </button>
          <button
            onClick={() => setManagerMode("grade")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold transition-colors ${
              managerMode === "grade"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <ClipboardEdit className="h-3.5 w-3.5" />
            Chấm bài của tôi
          </button>
        </div>
      )}

      {managerMode === "grade" && isDualRole ? (
        <LecturerSimpleWorkspace dot={dot} perms={perms} scopeToMySubcommitteesOnly />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 min-w-[300px]">
              {steps.map((s) => {
                const active = step === s.num;
                return (
                  <button
                    key={s.num}
                    onClick={() => setStep(s.num)}
                    className={`flex items-center justify-center sm:justify-start gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? "bg-indigo-600 text-white shadow-sm"
                        : s.ok
                        ? "bg-emerald-50/70 text-emerald-800 hover:bg-emerald-50"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        active
                          ? "bg-white/20 text-white"
                          : s.ok
                          ? "bg-emerald-500 text-white"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {s.ok && !active ? <CheckCircle2 className="h-3.5 w-3.5" /> : s.num}
                    </span>
                    <span className="truncate">
                      {s.num}. {s.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {step === 1 && <Step1ListImport dot={dot} perms={perms} />}
          {step === 2 && <Step2Subcommittees dot={dot} perms={perms} />}
          {step === 3 && (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 text-xs">
                <button
                  onClick={() => setStep3Tab("grading")}
                  className={`rounded-md px-3.5 py-1.5 font-semibold transition-colors ${
                    step3Tab === "grading"
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  Bảng điểm
                </button>
                <button
                  onClick={() => setStep3Tab("exemption")}
                  className={`rounded-md px-3.5 py-1.5 font-semibold transition-colors ${
                    step3Tab === "exemption"
                      ? "bg-violet-50 text-violet-700"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  Đặc cách ({progress.sv_dac_cach})
                </button>
              </div>
              {step3Tab === "grading" ? (
                <Step3Grading dot={dot} perms={perms} />
              ) : (
                <Step4Exemption dot={dot} perms={perms} />
              )}
            </div>
          )}
          {step === 4 && (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 text-xs">
                <button
                  onClick={() => setStep4Tab("documents")}
                  className={`rounded-md px-3.5 py-1.5 font-semibold transition-colors ${
                    step4Tab === "documents"
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  Quyết định & Excel
                </button>
                {canShowLockSubTab && (
                  <button
                    onClick={() => setStep4Tab("lock")}
                    className={`rounded-md px-3.5 py-1.5 font-semibold transition-colors ${
                      step4Tab === "lock"
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Chốt & Khóa đợt
                  </button>
                )}
              </div>
              {step4Tab === "documents" ? (
                <Step5Documents dot={dot} perms={perms} />
              ) : (
                <Step6Lock dot={dot} progress={progress} perms={perms} />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function BatchWorkspacePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">Đang tải...</div>}>
      <BatchWorkspaceInner />
    </Suspense>
  );
}
