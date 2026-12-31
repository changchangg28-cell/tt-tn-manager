"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Lock, Unlock } from "lucide-react";
import { useAppStore } from "@/context/AppStoreContext";
import { BatchProgress, DotBaoCao } from "@/types";
import { BatchPermissionResult } from "@/lib/permissions";

export function Step6Lock({
  dot,
  progress,
  perms,
}: {
  dot: DotBaoCao;
  progress: BatchProgress;
  perms: BatchPermissionResult;
}) {
  const { lockBatch, unlockBatch } = useAppStore();
  const [reason, setReason] = useState("");
  const [showUnlock, setShowUnlock] = useState(false);

  const locked = dot.trang_thai === "da_khoa";
  const allReady =
    progress.b1_ok && progress.b2_ok && progress.b3_ok && progress.b4_ok && progress.b5_ok;

  const items = [
    { label: "Bước 1: Đã có danh sách sinh viên / nhóm đề tài", ok: progress.b1_ok },
    { label: "Bước 2: Đã phân hội đồng & gán tiểu ban cho nhóm bình thường", ok: progress.b2_ok },
    { label: "Bước 3: Mọi sinh viên bình thường đã đủ điểm GVHD & Hội đồng", ok: progress.b3_ok },
    { label: "Bước 4: Sinh viên đặc cách đã đủ số QĐ & điểm quy đổi", ok: progress.b4_ok },
    { label: "Bước 5: Đã có đủ số & ngày QĐ Hội đồng và QĐ Công nhận", ok: progress.b5_ok },
  ];

  return (
    <div className="max-w-2xl space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <h3 className="text-base font-semibold text-slate-900">
          Checklist hoàn tất & Khóa đợt báo cáo
        </h3>
        <div className="space-y-2">
          {items.map((it, idx) => (
            <div
              key={idx}
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-medium ${
                it.ok
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                  : "border-amber-200 bg-amber-50/70 text-amber-800"
              }`}
            >
              {it.ok ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
              )}
              {it.label}
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-slate-100">
          {locked ? (
            <div className="space-y-3">
              <div className="rounded-lg bg-slate-100 border border-slate-200 p-3 text-xs text-slate-700 flex items-start gap-2">
                <Lock className="h-4 w-4 text-slate-600 mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold">Đợt báo cáo đã khóa (chỉ đọc)</div>
                  <div className="text-slate-500 mt-0.5">
                    Khóa bởi {dot.locked_by || "admin"} lúc{" "}
                    {dot.locked_at ? new Date(dot.locked_at).toLocaleString("vi-VN") : "—"}.
                  </div>
                </div>
              </div>
              {perms.canUnlockBatch ? (
                !showUnlock ? (
                  <button
                    onClick={() => setShowUnlock(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    <Unlock className="h-4 w-4" />
                    Mở khóa đợt (Chỉ Admin)
                  </button>
                ) : (
                  <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/40 p-3 text-xs">
                    <div className="font-semibold text-amber-900">
                      Xác nhận mở khóa đợt (ghi vào Audit Log)
                    </div>
                    <input
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Nhập lý do mở khóa..."
                      className="w-full rounded-lg border border-amber-200 bg-white px-3 py-1.5 outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          if (unlockBatch(dot.id, reason)) {
                            setShowUnlock(false);
                            setReason("");
                          }
                        }}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
                      >
                        Xác nhận mở khóa
                      </button>
                      <button
                        onClick={() => setShowUnlock(false)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700"
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                )
              ) : (
                <p className="text-[11px] text-slate-500">
                  Chỉ <b>Admin hệ thống</b> mới có quyền mở khóa đợt đã khóa.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <button
                disabled={!allReady || !perms.canLockBatch}
                onClick={() => lockBatch(dot.id)}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
              >
                <Lock className="h-4 w-4" />
                Khóa đợt báo cáo (Chuyển sang chỉ đọc)
              </button>
              {!perms.canLockBatch && (
                <p className="text-[11px] text-amber-700">
                  Bạn không có quyền khóa đợt báo cáo.
                </p>
              )}
              {perms.canLockBatch && !allReady && (
                <p className="text-[11px] text-slate-500">
                  Cần hoàn thành đủ 5 bước trên để khóa đợt báo cáo.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
