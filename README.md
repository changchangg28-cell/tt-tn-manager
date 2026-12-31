# TT & TN Manager — Source Code (v2.0)

Hệ thống Quản lý Thực tập & Tốt nghiệp (Next.js 14 static export + PHP PDO REST API + MySQL/MariaDB InnoDB).

## 1. Cấu trúc thư mục
- `src/`: Mã nguồn Frontend Next.js 14 (App Router, TypeScript, Tailwind CSS)
  - `src/app/`: Các trang (`dashboard`, `batches`, `batch`, `batch/review`, `batch/live`, `students`, `lecturers`, `analytics`, `settings`)
  - `src/components/`: Giao diện dùng chung (`AppShell`, `LoginScreen`, `ChangePasswordModal`, `StudentTimelineModal`, các bước quản lý đợt và giao diện chấm đơn giản cho GV)
  - `src/context/AppStoreContext.tsx`: Quản lý phiên đăng nhập, đồng bộ DB (debounce + hàng đợi tuần tự + polling version)
  - `src/lib/`: `apiClient.ts`, `permissions.ts` (RBAC 2 tầng), `scoring.ts`, `excelIO.ts`, `docExport.ts`, `autoAssign.ts`, `seedData.ts`
- `public/api/`: Backend PHP REST API + SQL
  - `index.php`: Router `/api/index.php?action=...`
  - `config.example.php`: File mẫu cấu hình kết nối MySQL (đổi tên thành `config.php` trên server thật — **không** commit file thật)
  - `install.php`: Trình khởi tạo 1 lần (chạy xong **phải xóa ngay** khỏi server)
  - `lib/`: `db.php`, `auth.php`, `rbac.php`, `state.php`, `mutations.php`
  - `sql/`: `schema.sql` (14 bảng InnoDB) & `seed_data.json`
- `supabase/migrations/`: Bản SQL PostgreSQL/Supabase tham khảo (17 bảng)
- `public/.htaccess`: Quy tắc HTTPS, không rewrite `/api/`, tương thích đường dẫn cũ `/batches/<id>`

## 2. Chạy / Build Frontend cục bộ
Yêu cầu: Node.js 18+

```bash
npm install
npm run dev      # chạy phát triển
npm run build    # xuất bản tĩnh ra thư mục out/ (kèm out/api/)
```

> Lưu ý: Để gọi API thật khi chạy `npm run dev`, trỏ biến môi trường `NEXT_PUBLIC_API_BASE` tới endpoint PHP đang chạy (ví dụ `https://your-domain/api/index.php`).

## 3. Triển khai lên hosting PHP + MySQL (DirectAdmin / cPanel)
1. Tạo database MySQL (charset `utf8mb4_unicode_ci`) và user có đủ quyền trên DB đó.
2. Upload toàn bộ nội dung thư mục `out/` (đã build) lên `public_html/`.
3. Trong `public_html/api/`, sao chép `config.example.php` thành `config.php` và điền thông tin thật (`db_host`, `db_name`, `db_user`, `db_pass`, `install_token` ngẫu nhiên).
4. Truy cập `https://your-domain/api/install.php?token=<install_token>` đúng 1 lần để tạo 14 bảng, nạp dữ liệu mẫu và tạo tài khoản ban đầu.
5. **Xóa vĩnh viễn** `public_html/api/install.php` ngay sau khi cài đặt thành công.
6. Đăng nhập bằng tài khoản khởi tạo và đổi mật khẩu ngay:
   - Admin: `admin@truong.edu.vn` / `Admin@2026`
   - Giảng viên (theo email trong danh mục): `Gv@2026`
