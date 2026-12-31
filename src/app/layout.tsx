import type { Metadata } from "next";
import "./globals.css";
import { AppStoreProvider } from "@/context/AppStoreContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "Hệ thống Quản lý Thực tập & Tốt nghiệp (v2.0)",
  description:
    "Nền tảng quản lý học phần Thực tập và Tốt nghiệp: đề tài nhóm/cá nhân, import Excel tự gán, Drive đọc trước cho hội đồng, phân tự động tiểu ban và xuất QĐ.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-[#FAFAFA] text-slate-900 font-sans antialiased">
        <AppStoreProvider>
          <AppShell>{children}</AppShell>
        </AppStoreProvider>
      </body>
    </html>
  );
}
