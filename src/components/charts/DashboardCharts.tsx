"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Cell,
} from "recharts";

export function CohortProgressChart({
  data,
}: {
  data: Array<{ name: string; dat: number; dang_lam: number; cho_lam_lai: number; chua_lam: number }>;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 16, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11, fill: "#64748B" }} />
          <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: "#0F172A", fontWeight: 500 }} width={92} />
          <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="dat" name="Đạt" stackId="a" fill="#10B981" radius={[0, 0, 0, 0]} />
          <Bar dataKey="dang_lam" name="Đang làm" stackId="a" fill="#F59E0B" />
          <Bar dataKey="cho_lam_lai" name="Chờ làm lại" stackId="a" fill="#EF4444" />
          <Bar dataKey="chua_lam" name="Chưa làm" stackId="a" fill="#CBD5E1" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ScoreHistogramChart({
  data,
}: {
  data: Array<{ range: string; count: number; color: string }>;
}) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="range" tick={{ fontSize: 11, fill: "#475569" }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
          <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }} />
          <Bar dataKey="count" name="Số sinh viên" radius={[6, 6, 0, 0]}>
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RubricRadarChart({
  data,
}: {
  data: Array<{ clo: string; avg: number; target: number }>;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="#E2E8F0" />
          <PolarAngleAxis dataKey="clo" tick={{ fontSize: 11, fill: "#334155", fontWeight: 500 }} />
          <PolarRadiusAxis domain={[0, 10]} tick={{ fontSize: 10, fill: "#94A3B8" }} />
          <Radar name="Điểm TB thực tế" dataKey="avg" stroke="#4F46E5" fill="#4F46E5" fillOpacity={0.28} />
          <Radar name="Mục tiêu kiểm định" dataKey="target" stroke="#10B981" fill="#10B981" fillOpacity={0.1} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SubcommitteeSpreadChart({
  data,
}: {
  data: Array<{ name: string; min: number; avg: number; max: number }>;
}) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#334155" }} />
          <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: "#64748B" }} />
          <Tooltip contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="min" name="Thấp nhất" fill="#94A3B8" radius={[4, 4, 0, 0]} />
          <Bar dataKey="avg" name="Trung bình" fill="#4F46E5" radius={[4, 4, 0, 0]} />
          <Bar dataKey="max" name="Cao nhất" fill="#10B981" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
