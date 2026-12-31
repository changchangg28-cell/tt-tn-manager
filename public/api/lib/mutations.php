<?php
if (!defined('TT_TN_API')) {
    http_response_code(403);
    exit;
}

function finish_mutation(PDO $pdo, array $user, bool $includeState = true, array $extra = []): void {
    $ver = bump_version_seq($pdo);
    $resp = array_merge([
        'ok' => true,
        'version_seq' => $ver,
    ], $extra);
    if ($includeState) {
        $resp['state'] = load_app_state($pdo, $user);
        if ($user['role'] === 'admin') {
            $resp['user_accounts'] = load_user_accounts($pdo);
        }
    }
    json_response($resp, 200);
}

function count_prior_attempts(PDO $pdo, string $mssv, string $hocPhan): int {
    $stmt = $pdo->prepare(
        'SELECT COUNT(*) FROM luot_bao_caos l
         INNER JOIN dot_bao_caos d ON d.id = l.dot_id
         WHERE l.sinh_vien_mssv = :mssv AND d.hoc_phan = :hp AND l.trang_thai_du_thi <> \'hoan_rut\''
    );
    $stmt->execute([':mssv' => $mssv, ':hp' => $hocPhan]);
    return (int)$stmt->fetchColumn();
}

function dispatch_mutation(string $action, PDO $pdo, array $user, array $body): bool {
    $actor = $user['email'];

    switch ($action) {
        case 'update_settings': {
            require_admin($user);
            $patch = isset($body['patch']) && is_array($body['patch']) ? $body['patch'] : [];
            if (!$patch) {
                json_error('Không có dữ liệu cấu hình cần cập nhật.', 400);
            }
            $pdo->beginTransaction();
            $current = load_cai_dat($pdo);
            foreach ($patch as $k => $v) {
                if ($k === 'phan_quyen') {
                    $current['phan_quyen'] = normalize_permission_matrix($v);
                } else {
                    $current[$k] = $v;
                }
            }
            $upd = $pdo->prepare('UPDATE cai_dat SET config_json = :cfg WHERE id = 1');
            $upd->execute([':cfg' => json_encode($current, JSON_UNESCAPED_UNICODE)]);
            append_audit_log(
                $pdo,
                $actor,
                'CAP_NHAT_CAI_DAT',
                'Cài đặt hệ thống',
                'Cập nhật cấu hình: ' . implode(', ', array_keys($patch)) . '.'
            );
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver], 200);
        }

        case 'import_backup_json': {
            require_admin($user);
            $data = isset($body['data']) && is_array($body['data']) ? $body['data'] : null;
            if (!$data || !isset($data['sinh_viens']) || !is_array($data['sinh_viens']) || !isset($data['dot_bao_caos']) || !is_array($data['dot_bao_caos'])) {
                json_error('Cấu trúc JSON không hợp lệ (thiếu sinh_viens / dot_bao_caos).', 400);
            }
            $pdo->beginTransaction();
            $counts = seed_relational_data($pdo, $data, true);
            append_audit_log(
                $pdo,
                $actor,
                'KHOI_PHUC_BACKUP',
                'Toàn hệ thống',
                "Khôi phục backup JSON: {$counts['sinh_viens']} SV, {$counts['dot_bao_caos']} đợt."
            );
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response([
                'ok' => true,
                'version_seq' => $ver,
                'counts' => $counts,
                'state' => load_app_state($pdo, $user),
                'user_accounts' => load_user_accounts($pdo),
            ], 200);
        }

        case 'reset_demo_data': {
            require_admin($user);
            $seedPath = __DIR__ . '/../sql/seed_data.json';
            if (!is_file($seedPath)) {
                json_error('Không tìm thấy tệp dữ liệu mẫu seed_data.json trên máy chủ.', 500);
            }
            $seedData = json_decode(file_get_contents($seedPath), true);
            if (!is_array($seedData)) {
                json_error('Không đọc được dữ liệu mẫu seed_data.json.', 500);
            }
            $pdo->beginTransaction();
            $counts = seed_relational_data($pdo, $seedData, true);
            append_audit_log($pdo, $actor, 'RESET_DEMO', 'Toàn hệ thống', 'Đặt lại toàn bộ dữ liệu mẫu v2.0.');
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response([
                'ok' => true,
                'version_seq' => $ver,
                'counts' => $counts,
                'state' => load_app_state($pdo, $user),
                'user_accounts' => load_user_accounts($pdo),
            ], 200);
        }

        case 'update_lecturer': {
            require_admin($user);
            $id = trim((string)($body['id'] ?? ''));
            $patch = isset($body['patch']) && is_array($body['patch']) ? $body['patch'] : [];
            if ($id === '' || !$patch) {
                json_error('Thiếu mã giảng viên hoặc dữ liệu cập nhật.', 400);
            }
            $allowedCols = [
                'ma_gv' => 'str',
                'hoc_vi' => 'str',
                'ho_ten' => 'str',
                'chuc_vu' => 'str',
                'don_vi' => 'str',
                'email' => 'email',
                'sdt' => 'str_null',
                'han_muc_sv' => 'int',
                'co_the_lam_truong_tb' => 'bool',
                'co_the_lam_thu_ky' => 'bool',
                'dang_hoat_dong' => 'bool',
            ];
            $sets = [];
            $params = [':id' => $id];
            foreach ($allowedCols as $col => $type) {
                if (!array_key_exists($col, $patch)) {
                    continue;
                }
                $sets[] = "`{$col}` = :{$col}";
                if ($type === 'bool') {
                    $params[":{$col}"] = !empty($patch[$col]) ? 1 : 0;
                } elseif ($type === 'int') {
                    $params[":{$col}"] = max(0, (int)$patch[$col]);
                } elseif ($type === 'email') {
                    $params[":{$col}"] = strtolower(trim((string)$patch[$col]));
                } elseif ($type === 'str_null') {
                    $params[":{$col}"] = ($patch[$col] === '' || $patch[$col] === null) ? null : (string)$patch[$col];
                } else {
                    $params[":{$col}"] = (string)$patch[$col];
                }
            }
            if (!$sets) {
                json_error('Không có trường hợp lệ để cập nhật.', 400);
            }
            $pdo->beginTransaction();
            $sql = 'UPDATE giang_viens SET ' . implode(', ', $sets) . ' WHERE id = :id';
            $pdo->prepare($sql)->execute($params);
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'add_lecturer': {
            require_admin($user);
            $gv = isset($body['gv']) && is_array($body['gv']) ? $body['gv'] : $body;
            $maGv = trim((string)($gv['ma_gv'] ?? ''));
            $hoTen = trim((string)($gv['ho_ten'] ?? ''));
            $email = strtolower(trim((string)($gv['email'] ?? '')));
            if ($maGv === '' || $hoTen === '' || $email === '') {
                json_error('Vui lòng nhập đầy đủ Mã GV, Họ tên và Email.', 400);
            }
            $id = valid_client_id($gv['id'] ?? null, 'gv');
            $pdo->beginTransaction();
            $pdo->prepare(
                'INSERT INTO giang_viens (id, ma_gv, hoc_vi, ho_ten, chuc_vu, don_vi, email, sdt, han_muc_sv, co_the_lam_truong_tb, co_the_lam_thu_ky, dang_hoat_dong)
                 VALUES (:id, :ma_gv, :hoc_vi, :ho_ten, :chuc_vu, :don_vi, :email, :sdt, :han_muc, :truong, :thuky, :active)'
            )->execute([
                ':id' => $id,
                ':ma_gv' => $maGv,
                ':hoc_vi' => trim((string)($gv['hoc_vi'] ?? '')),
                ':ho_ten' => $hoTen,
                ':chuc_vu' => trim((string)($gv['chuc_vu'] ?? 'Giảng viên')),
                ':don_vi' => trim((string)($gv['don_vi'] ?? '')),
                ':email' => $email,
                ':sdt' => !empty($gv['sdt']) ? (string)$gv['sdt'] : null,
                ':han_muc' => isset($gv['han_muc_sv']) ? max(1, (int)$gv['han_muc_sv']) : 10,
                ':truong' => !empty($gv['co_the_lam_truong_tb']) ? 1 : 0,
                ':thuky' => !empty($gv['co_the_lam_thu_ky']) ? 1 : 0,
                ':active' => array_key_exists('dang_hoat_dong', $gv) ? (!empty($gv['dang_hoat_dong']) ? 1 : 0) : 1,
            ]);
            append_audit_log($pdo, $actor, 'THEM_GV', $hoTen, "Thêm giảng viên {$maGv} ({$email}).");
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'add_student': {
            require_admin($user);
            $sv = isset($body['sv']) && is_array($body['sv']) ? $body['sv'] : $body;
            $mssv = trim((string)($sv['mssv'] ?? ''));
            $ten = trim((string)($sv['ten'] ?? ''));
            if ($mssv === '' || $ten === '') {
                json_error('Vui lòng nhập MSSV và tên sinh viên.', 400);
            }
            $pdo->beginTransaction();
            $chk = $pdo->prepare('SELECT mssv FROM sinh_viens WHERE mssv = :mssv LIMIT 1');
            $chk->execute([':mssv' => $mssv]);
            if (!$chk->fetch()) {
                $pdo->prepare(
                    'INSERT INTO sinh_viens (mssv, ho_dem, ten, lop, khoa_hoc, email, sdt, ghi_chu)
                     VALUES (:mssv, :ho_dem, :ten, :lop, :khoa_hoc, :email, :sdt, :ghi_chu)'
                )->execute([
                    ':mssv' => $mssv,
                    ':ho_dem' => trim((string)($sv['ho_dem'] ?? '')),
                    ':ten' => $ten,
                    ':lop' => trim((string)($sv['lop'] ?? '')),
                    ':khoa_hoc' => trim((string)($sv['khoa_hoc'] ?? '')),
                    ':email' => trim((string)($sv['email'] ?? '')),
                    ':sdt' => trim((string)($sv['sdt'] ?? '')),
                    ':ghi_chu' => isset($sv['ghi_chu']) && $sv['ghi_chu'] !== '' ? (string)$sv['ghi_chu'] : null,
                ]);
            }
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'create_batch': {
            if (!can_create_batch($pdo, $user)) {
                json_error('Bạn không có quyền tạo đợt báo cáo mới.', 403);
            }
            $tenDot = trim((string)($body['ten_dot'] ?? ''));
            $hocPhan = ($body['hoc_phan'] ?? 'TT') === 'TN' ? 'TN' : 'TT';
            $loaiDot = in_array($body['loai_dot'] ?? 'chinh_thuc', ['chinh_thuc', 'lan_2', 'bo_sung'], true)
                ? $body['loai_dot']
                : 'chinh_thuc';
            $thang = max(1, min(12, (int)($body['thang'] ?? date('n'))));
            $nam = max(2020, min(2100, (int)($body['nam'] ?? date('Y'))));
            $wg = max(0, min(100, (int)($body['trong_so_gvhd'] ?? 20)));
            $wh = max(0, min(100, (int)($body['trong_so_hd'] ?? 80)));
            if ($tenDot === '') {
                json_error('Vui lòng nhập tên đợt báo cáo.', 400);
            }
            if ($wg + $wh !== 100) {
                json_error('Tổng trọng số GVHD và Hội đồng phải bằng 100%.', 400);
            }
            $settings = load_cai_dat($pdo);
            $dotId = valid_client_id($body['id'] ?? null, 'dot');
            $truongId = !empty($body['truong_hoi_dong_id'])
                ? (string)$body['truong_hoi_dong_id']
                : ($user['role'] === 'lecturer' ? $user['giang_vien_id'] : null);
            $initialStudents = isset($body['initialStudents']) && is_array($body['initialStudents']) ? $body['initialStudents'] : [];
            $snapshot = [
                'diem_dat' => $settings['diem_dat'] ?? 5.0,
                'bat_diem_liet_thanh_phan' => !empty($settings['bat_diem_liet_thanh_phan']),
                'nguong_diem_liet_gvhd' => $settings['nguong_diem_liet_gvhd'] ?? 5.0,
                'nguong_diem_liet_hd' => $settings['nguong_diem_liet_hd'] ?? 5.0,
                'nguong_canh_bao_lech_hd' => $settings['nguong_canh_bao_lech_hd'] ?? 2.0,
                'dac_cach_hien_trong_qd_hd' => $settings['dac_cach_hien_trong_qd_hd'] ?? 'chung_co_ghi_chu',
                'kiem_tra_tien_quyet_tt_truoc_tn' => $settings['kiem_tra_tien_quyet_tt_truoc_tn'] ?? 'canh_bao',
                'the_thuc_qd' => $settings['the_thuc_qd'] ?? [],
            ];
            $chptd = [
                'so_thanh_vien_moi_tb' => 3,
                'giu_gv_da_gan' => true,
                'tranh_gvhd_cham_nhom_minh' => true,
                'gom_theo_tu_khoa' => false,
            ];

            $pdo->beginTransaction();
            $pdo->prepare(
                'INSERT INTO dot_bao_caos (
                    id, hoc_phan, loai_dot, ten_dot, thang, nam, ma_mon, trong_so_gvhd, trong_so_hd,
                    truong_hoi_dong_id, link_drive_dot, cau_hinh_phan_tu_dong_json, snapshot_cai_dat_json, trang_thai
                ) VALUES (
                    :id, :hp, :loai, :ten, :thang, :nam, :ma_mon, :wg, :wh,
                    :truong, :drive, :chptd, :snap, :tt
                )'
            )->execute([
                ':id' => $dotId,
                ':hp' => $hocPhan,
                ':loai' => $loaiDot,
                ':ten' => $tenDot,
                ':thang' => $thang,
                ':nam' => $nam,
                ':ma_mon' => $hocPhan === 'TT' ? ($settings['ma_mon_tt'] ?? 'IT491') : ($settings['ma_mon_tn'] ?? 'IT499'),
                ':wg' => $wg,
                ':wh' => $wh,
                ':truong' => $truongId,
                ':drive' => (string)($body['link_drive_dot'] ?? ''),
                ':chptd' => json_encode($chptd, JSON_UNESCAPED_UNICODE),
                ':snap' => json_encode($snapshot, JSON_UNESCAPED_UNICODE),
                ':tt' => count($initialStudents) > 0 ? 'dang_thuc_hien' : 'nhap',
            ]);

            $addedCount = 0;
            $insNhom = $pdo->prepare(
                'INSERT INTO nhom_de_tais (id, dot_id, ma_nhom, hinh_thuc, ten_de_tai, tu_khoa_json)
                 VALUES (:id, :dot_id, :ma, \'ca_nhan\', \'(Chưa cập nhật đề tài)\', \'[]\')'
            );
            $insLuot = $pdo->prepare(
                'INSERT INTO luot_bao_caos (id, dot_id, sinh_vien_mssv, nhom_de_tai_id, lan_thu, ten_de_tai, trang_thai_du_thi)
                 VALUES (:id, :dot_id, :mssv, :nhom_id, :lan_thu, \'(Chưa cập nhật đề tài)\', \'binh_thuong\')'
            );
            foreach ($initialStudents as $mssvRaw) {
                $mssv = trim((string)$mssvRaw);
                if ($mssv === '') {
                    continue;
                }
                $chkSv = $pdo->prepare('SELECT mssv FROM sinh_viens WHERE mssv = :mssv LIMIT 1');
                $chkSv->execute([':mssv' => $mssv]);
                if (!$chkSv->fetch()) {
                    continue;
                }
                $nhomId = make_id('nh');
                $insNhom->execute([':id' => $nhomId, ':dot_id' => $dotId, ':ma' => 'CN-' . $mssv]);
                $insLuot->execute([
                    ':id' => make_id('lr'),
                    ':dot_id' => $dotId,
                    ':mssv' => $mssv,
                    ':nhom_id' => $nhomId,
                    ':lan_thu' => count_prior_attempts($pdo, $mssv, $hocPhan) + 1,
                ]);
                $addedCount++;
            }

            append_audit_log(
                $pdo,
                $actor,
                'TAO_DOT',
                $tenDot,
                "Tạo đợt mới ({$wg}/{$wh})" . ($addedCount > 0 ? " với {$addedCount} SV." : '.'),
                $dotId
            );
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response([
                'ok' => true,
                'id' => $dotId,
                'version_seq' => $ver,
                'state' => load_app_state($pdo, $user),
            ], 200);
        }

        case 'update_batch': {
            $dotId = trim((string)($body['dot_id'] ?? ''));
            $patch = isset($body['patch']) && is_array($body['patch']) ? $body['patch'] : [];
            $allowWhenLocked = !empty($body['allow_when_locked']);
            if ($dotId === '' || !$patch) {
                json_error('Thiếu mã đợt hoặc dữ liệu cập nhật.', 400);
            }
            require_manage_batch($pdo, $user, $dotId, !$allowWhenLocked);

            $allowedCols = [
                'ten_dot' => 'str',
                'hoc_phan' => 'str',
                'loai_dot' => 'str',
                'thang' => 'int',
                'nam' => 'int',
                'ma_mon' => 'str',
                'trong_so_gvhd' => 'int',
                'trong_so_hd' => 'int',
                'rubric_gvhd_id' => 'str_null',
                'rubric_hd_id' => 'str_null',
                'link_drive_dot' => 'str_null',
                'cau_hinh_phan_tu_dong' => 'json_cau_hinh_phan_tu_dong_json',
                'so_qd_phan_cong' => 'str_null',
                'ngay_qd_phan_cong' => 'str_null',
                'so_qd_hoi_dong' => 'str_null',
                'ngay_qd_hoi_dong' => 'str_null',
                'so_qd_cong_nhan' => 'str_null',
                'ngay_qd_cong_nhan' => 'str_null',
                'so_to_trinh_dac_cach' => 'str_null',
                'ngay_to_trinh' => 'str_null',
                'trang_thai' => 'str',
                'ghi_chu' => 'str_null',
            ];
            $sets = [];
            $params = [':id' => $dotId];
            $updatedKeys = [];
            foreach ($allowedCols as $key => $spec) {
                if (!array_key_exists($key, $patch)) {
                    continue;
                }
                if ($key === 'trang_thai' && $patch[$key] === 'da_khoa') {
                    // Must use lock_batch endpoint
                    continue;
                }
                $updatedKeys[] = $key;
                if (strpos($spec, 'json_') === 0) {
                    $col = substr($spec, 5);
                    $sets[] = "`{$col}` = :{$col}";
                    $params[":{$col}"] = json_encode($patch[$key], JSON_UNESCAPED_UNICODE);
                } elseif ($spec === 'int') {
                    $sets[] = "`{$key}` = :{$key}";
                    $params[":{$key}"] = (int)$patch[$key];
                } elseif ($spec === 'str_null') {
                    $sets[] = "`{$key}` = :{$key}";
                    $params[":{$key}"] = $patch[$key] === null ? null : (string)$patch[$key];
                } else {
                    $sets[] = "`{$key}` = :{$key}";
                    $params[":{$key}"] = (string)$patch[$key];
                }
            }
            if (!$sets) {
                json_response(['ok' => true, 'version_seq' => get_version_seq($pdo)], 200);
            }
            $pdo->beginTransaction();
            $dot = get_batch_row($pdo, $dotId);
            $pdo->prepare('UPDATE dot_bao_caos SET ' . implode(', ', $sets) . ' WHERE id = :id')->execute($params);
            append_audit_log(
                $pdo,
                $actor,
                'CAP_NHAT_DOT',
                $dot ? $dot['ten_dot'] : $dotId,
                'Cập nhật: ' . implode(', ', $updatedKeys),
                $dotId
            );
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver], 200);
        }

        case 'set_batch_chair': {
            require_admin($user);
            $dotId = trim((string)($body['dot_id'] ?? ''));
            $gvId = isset($body['giang_vien_id']) && $body['giang_vien_id'] !== '' ? (string)$body['giang_vien_id'] : null;
            if ($dotId === '') {
                json_error('Thiếu mã đợt.', 400);
            }
            if (is_batch_locked($pdo, $dotId)) {
                json_error('Đợt đã khóa — không thể đổi Trưởng Hội đồng.', 409);
            }
            $pdo->beginTransaction();
            $dot = get_batch_row($pdo, $dotId);
            if (!$dot) {
                $pdo->rollBack();
                json_error('Không tìm thấy đợt báo cáo.', 404);
            }
            $gv = null;
            if ($gvId !== null) {
                $s = $pdo->prepare('SELECT * FROM giang_viens WHERE id = :id LIMIT 1');
                $s->execute([':id' => $gvId]);
                $gv = $s->fetch();
                if (!$gv) {
                    $pdo->rollBack();
                    json_error('Không tìm thấy giảng viên.', 404);
                }
            }
            $pdo->prepare('UPDATE dot_bao_caos SET truong_hoi_dong_id = :gv WHERE id = :id')
                ->execute([':gv' => $gvId, ':id' => $dotId]);
            append_audit_log(
                $pdo,
                $actor,
                'CHI_DINH_TRUONG_HD',
                $dot['ten_dot'],
                $gv ? ('Chỉ định ' . format_gv_name($gv) . ' làm Trưởng Hội đồng.') : 'Gỡ Trưởng Hội đồng.',
                $dotId
            );
            finish_mutation($pdo, $user);
        }

        case 'lock_batch': {
            $dotId = trim((string)($body['dot_id'] ?? ''));
            $perms = resolve_batch_permissions($pdo, $user, $dotId);
            if (!$perms['canLockBatch']) {
                json_error('Bạn không có quyền khóa đợt báo cáo.', 403);
            }
            $pdo->beginTransaction();
            $dot = get_batch_row($pdo, $dotId);
            if (!$dot) {
                $pdo->rollBack();
                json_error('Không tìm thấy đợt báo cáo.', 404);
            }
            $pdo->prepare(
                'UPDATE dot_bao_caos SET trang_thai = \'da_khoa\', locked_at = :lat, locked_by = :lby WHERE id = :id'
            )->execute([':lat' => now_iso(), ':lby' => $actor, ':id' => $dotId]);
            append_audit_log($pdo, $actor, 'KHOA_DOT', $dot['ten_dot'], 'Khóa đợt báo cáo — dữ liệu chuyển sang chỉ đọc.', $dotId);
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'unlock_batch': {
            require_admin($user);
            $dotId = trim((string)($body['dot_id'] ?? ''));
            $reason = trim((string)($body['reason'] ?? ''));
            if ($reason === '') {
                json_error('Vui lòng nhập lý do mở khóa đợt.', 400);
            }
            $pdo->beginTransaction();
            $dot = get_batch_row($pdo, $dotId);
            if (!$dot) {
                $pdo->rollBack();
                json_error('Không tìm thấy đợt báo cáo.', 404);
            }
            $pdo->prepare(
                'UPDATE dot_bao_caos SET trang_thai = \'hoan_tat\', locked_at = NULL, locked_by = NULL, ly_do_mo_khoa = :reason WHERE id = :id'
            )->execute([':reason' => $reason, ':id' => $dotId]);
            append_audit_log($pdo, $actor, 'MO_KHOA_DOT', $dot['ten_dot'], 'Admin mở khóa đợt để chỉnh sửa.', $dotId, $reason);
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'add_tieu_ban': {
            $dotId = trim((string)($body['dot_id'] ?? ''));
            $params = isset($body['params']) && is_array($body['params']) ? $body['params'] : [];
            require_manage_batch($pdo, $user, $dotId, true);
            $ten = trim((string)($params['ten_tieu_ban'] ?? ''));
            if ($ten === '') {
                json_error('Vui lòng nhập tên tiểu ban.', 400);
            }
            $pdo->beginTransaction();
            $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM tieu_bans WHERE dot_id = :dot_id');
            $cntStmt->execute([':dot_id' => $dotId]);
            $order = ((int)$cntStmt->fetchColumn()) + 1;
            $tbId = valid_client_id($body['id'] ?? null, 'tb');
            $pdo->prepare(
                'INSERT INTO tieu_bans (id, dot_id, ten_tieu_ban, ngay_bao_ve, gio_bat_dau, gio_ket_thuc, phong, thu_tu)
                 VALUES (:id, :dot_id, :ten, :ngay, :gbd, :gkt, :phong, :thu_tu)'
            )->execute([
                ':id' => $tbId,
                ':dot_id' => $dotId,
                ':ten' => $ten,
                ':ngay' => $params['ngay_bao_ve'] ?? null,
                ':gbd' => $params['gio_bat_dau'] ?? null,
                ':gkt' => $params['gio_ket_thuc'] ?? null,
                ':phong' => $params['phong'] ?? null,
                ':thu_tu' => $order,
            ]);
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'id' => $tbId, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'update_tieu_ban': {
            $tbId = trim((string)($body['tb_id'] ?? ''));
            $patch = isset($body['patch']) && is_array($body['patch']) ? $body['patch'] : [];
            $stmt = $pdo->prepare('SELECT dot_id FROM tieu_bans WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $tbId]);
            $tb = $stmt->fetch();
            if (!$tb) {
                json_error('Không tìm thấy tiểu ban.', 404);
            }
            require_manage_batch($pdo, $user, $tb['dot_id'], true);
            $sets = [];
            $params = [':id' => $tbId];
            foreach (['ten_tieu_ban', 'ngay_bao_ve', 'gio_bat_dau', 'gio_ket_thuc', 'phong'] as $col) {
                if (array_key_exists($col, $patch)) {
                    $sets[] = "`{$col}` = :{$col}";
                    $params[":{$col}"] = $patch[$col] === null ? null : (string)$patch[$col];
                }
            }
            if (array_key_exists('thu_tu', $patch)) {
                $sets[] = '`thu_tu` = :thu_tu';
                $params[':thu_tu'] = (int)$patch['thu_tu'];
            }
            if (!$sets) {
                json_response(['ok' => true, 'version_seq' => get_version_seq($pdo)], 200);
            }
            $pdo->beginTransaction();
            $pdo->prepare('UPDATE tieu_bans SET ' . implode(', ', $sets) . ' WHERE id = :id')->execute($params);
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver], 200);
        }

        case 'delete_tieu_ban': {
            $tbId = trim((string)($body['tb_id'] ?? ''));
            $stmt = $pdo->prepare('SELECT dot_id FROM tieu_bans WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $tbId]);
            $tb = $stmt->fetch();
            if (!$tb) {
                json_error('Không tìm thấy tiểu ban.', 404);
            }
            require_manage_batch($pdo, $user, $tb['dot_id'], true);
            $pdo->beginTransaction();
            $pdo->prepare('UPDATE nhom_de_tais SET tieu_ban_id = NULL WHERE tieu_ban_id = :id')->execute([':id' => $tbId]);
            $pdo->prepare('UPDATE luot_bao_caos SET tieu_ban_id = NULL WHERE tieu_ban_id = :id')->execute([':id' => $tbId]);
            $pdo->prepare('DELETE FROM tieu_bans WHERE id = :id')->execute([':id' => $tbId]);
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'add_council_member': {
            $tbId = trim((string)($body['tieu_ban_id'] ?? ''));
            $gvId = trim((string)($body['giang_vien_id'] ?? ''));
            $vaiTro = in_array($body['vai_tro'] ?? '', ['truong_tieu_ban', 'thu_ky', 'thanh_vien', 'phan_bien'], true)
                ? $body['vai_tro']
                : 'thanh_vien';
            $stmt = $pdo->prepare('SELECT dot_id FROM tieu_bans WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $tbId]);
            $tb = $stmt->fetch();
            if (!$tb) {
                json_error('Không tìm thấy tiểu ban.', 404);
            }
            require_manage_batch($pdo, $user, $tb['dot_id'], true);

            $gvStmt = $pdo->prepare('SELECT * FROM giang_viens WHERE id = :id LIMIT 1');
            $gvStmt->execute([':id' => $gvId]);
            $gv = $gvStmt->fetch();
            if (!$gv) {
                json_error('Không tìm thấy giảng viên.', 404);
            }
            $chk = $pdo->prepare('SELECT id FROM thanh_vien_hds WHERE tieu_ban_id = :tb AND giang_vien_id = :gv LIMIT 1');
            $chk->execute([':tb' => $tbId, ':gv' => $gvId]);
            if ($chk->fetch()) {
                json_error('Giảng viên này đã có trong tiểu ban.', 409);
            }

            $pdo->beginTransaction();
            $cnt = $pdo->prepare('SELECT COUNT(*) FROM thanh_vien_hds WHERE tieu_ban_id = :tb');
            $cnt->execute([':tb' => $tbId]);
            $order = ((int)$cnt->fetchColumn()) + 1;
            $pdo->prepare(
                'INSERT INTO thanh_vien_hds (id, tieu_ban_id, giang_vien_id, vai_tro, snapshot_hoc_vi, snapshot_ho_ten, snapshot_chuc_vu, thu_tu)
                 VALUES (:id, :tb, :gv, :vt, :hv, :ht, :cv, :tt)'
            )->execute([
                ':id' => make_id('tv'),
                ':tb' => $tbId,
                ':gv' => $gvId,
                ':vt' => $vaiTro,
                ':hv' => $gv['hoc_vi'],
                ':ht' => $gv['ho_ten'],
                ':cv' => $gv['chuc_vu'],
                ':tt' => $order,
            ]);
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'update_council_member_role': {
            $memberId = trim((string)($body['member_id'] ?? ''));
            $vaiTro = in_array($body['vai_tro'] ?? '', ['truong_tieu_ban', 'thu_ky', 'thanh_vien', 'phan_bien'], true)
                ? $body['vai_tro']
                : '';
            if ($memberId === '' || $vaiTro === '') {
                json_error('Thiếu thông tin thành viên hoặc vai trò.', 400);
            }
            $stmt = $pdo->prepare(
                'SELECT tb.dot_id FROM thanh_vien_hds tv
                 INNER JOIN tieu_bans tb ON tb.id = tv.tieu_ban_id
                 WHERE tv.id = :id LIMIT 1'
            );
            $stmt->execute([':id' => $memberId]);
            $row = $stmt->fetch();
            if (!$row) {
                json_error('Không tìm thấy thành viên hội đồng.', 404);
            }
            require_manage_batch($pdo, $user, $row['dot_id'], true);
            $pdo->beginTransaction();
            $pdo->prepare('UPDATE thanh_vien_hds SET vai_tro = :vt WHERE id = :id')
                ->execute([':vt' => $vaiTro, ':id' => $memberId]);
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'remove_council_member': {
            $memberId = trim((string)($body['member_id'] ?? ''));
            $stmt = $pdo->prepare(
                'SELECT tb.dot_id FROM thanh_vien_hds tv
                 INNER JOIN tieu_bans tb ON tb.id = tv.tieu_ban_id
                 WHERE tv.id = :id LIMIT 1'
            );
            $stmt->execute([':id' => $memberId]);
            $row = $stmt->fetch();
            if (!$row) {
                json_error('Không tìm thấy thành viên hội đồng.', 404);
            }
            require_manage_batch($pdo, $user, $row['dot_id'], true);
            $pdo->beginTransaction();
            $pdo->prepare('DELETE FROM thanh_vien_hds WHERE id = :id')->execute([':id' => $memberId]);
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'apply_auto_assign_lecturers': {
            $dotId = trim((string)($body['dot_id'] ?? ''));
            $proposals = isset($body['proposals']) && is_array($body['proposals']) ? $body['proposals'] : [];
            require_manage_batch($pdo, $user, $dotId, true);

            $pdo->beginTransaction();
            $dot = get_batch_row($pdo, $dotId);
            $gvMap = [];
            foreach ($pdo->query('SELECT * FROM giang_viens')->fetchAll() as $g) {
                $gvMap[$g['id']] = $g;
            }
            $totalCreated = 0;
            foreach ($proposals as $prop) {
                $tbId = (string)($prop['tieu_ban_id'] ?? '');
                if ($tbId === '') {
                    continue;
                }
                $chkTb = $pdo->prepare('SELECT id FROM tieu_bans WHERE id = :id AND dot_id = :dot LIMIT 1');
                $chkTb->execute([':id' => $tbId, ':dot' => $dotId]);
                if (!$chkTb->fetch()) {
                    continue;
                }
                $oldStmt = $pdo->prepare('SELECT * FROM thanh_vien_hds WHERE tieu_ban_id = :tb');
                $oldStmt->execute([':tb' => $tbId]);
                $oldMap = [];
                foreach ($oldStmt->fetchAll() as $om) {
                    $oldMap[$om['giang_vien_id']] = $om;
                }
                $keepIds = [];
                $members = isset($prop['members']) && is_array($prop['members']) ? $prop['members'] : [];
                $order = 1;
                foreach ($members as $m) {
                    $gvId = (string)($m['giang_vien_id'] ?? '');
                    if (!isset($gvMap[$gvId])) {
                        continue;
                    }
                    $vaiTro = in_array($m['vai_tro'] ?? '', ['truong_tieu_ban', 'thu_ky', 'thanh_vien', 'phan_bien'], true)
                        ? $m['vai_tro']
                        : 'thanh_vien';
                    $gv = $gvMap[$gvId];
                    if (isset($oldMap[$gvId])) {
                        $keepId = $oldMap[$gvId]['id'];
                        $pdo->prepare('UPDATE thanh_vien_hds SET vai_tro = :vt, thu_tu = :tt WHERE id = :id')
                            ->execute([':vt' => $vaiTro, ':tt' => $order, ':id' => $keepId]);
                        $keepIds[] = $keepId;
                    } else {
                        $newId = make_id('tv');
                        $pdo->prepare(
                            'INSERT INTO thanh_vien_hds (id, tieu_ban_id, giang_vien_id, vai_tro, snapshot_hoc_vi, snapshot_ho_ten, snapshot_chuc_vu, thu_tu)
                             VALUES (:id, :tb, :gv, :vt, :hv, :ht, :cv, :tt)'
                        )->execute([
                            ':id' => $newId,
                            ':tb' => $tbId,
                            ':gv' => $gvId,
                            ':vt' => $vaiTro,
                            ':hv' => $gv['hoc_vi'],
                            ':ht' => $gv['ho_ten'],
                            ':cv' => $gv['chuc_vu'],
                            ':tt' => $order,
                        ]);
                        $keepIds[] = $newId;
                    }
                    $order++;
                    $totalCreated++;
                }
                // Remove old members no longer in proposal
                foreach ($oldMap as $om) {
                    if (!in_array($om['id'], $keepIds, true)) {
                        $pdo->prepare('DELETE FROM thanh_vien_hds WHERE id = :id')->execute([':id' => $om['id']]);
                    }
                }
            }
            append_audit_log(
                $pdo,
                $actor,
                'PHAN_TU_DONG_GV',
                $dot ? $dot['ten_dot'] : $dotId,
                "Phân tự động {$totalCreated} lượt giảng viên vào " . count($proposals) . ' tiểu ban.',
                $dotId
            );
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'apply_auto_assign_groups': {
            $dotId = trim((string)($body['dot_id'] ?? ''));
            $assignments = isset($body['assignments']) && is_array($body['assignments']) ? $body['assignments'] : [];
            require_manage_batch($pdo, $user, $dotId, true);

            $pdo->beginTransaction();
            $dot = get_batch_row($pdo, $dotId);
            $updNhom = $pdo->prepare('UPDATE nhom_de_tais SET tieu_ban_id = :tb WHERE id = :id AND dot_id = :dot');
            $updLuot = $pdo->prepare('UPDATE luot_bao_caos SET tieu_ban_id = :tb WHERE nhom_de_tai_id = :nid AND dot_id = :dot');
            foreach ($assignments as $a) {
                $nid = (string)($a['nhom_de_tai_id'] ?? '');
                if ($nid === '') {
                    continue;
                }
                $tbId = !empty($a['tieu_ban_id']) ? (string)$a['tieu_ban_id'] : null;
                $updNhom->execute([':tb' => $tbId, ':id' => $nid, ':dot' => $dotId]);
                $updLuot->execute([':tb' => $tbId, ':nid' => $nid, ':dot' => $dotId]);
            }
            append_audit_log(
                $pdo,
                $actor,
                'PHAN_TU_DONG_NHOM',
                $dot ? $dot['ten_dot'] : $dotId,
                'Phân tự động ' . count($assignments) . ' nhóm/đề tài (tự đồng bộ thành viên).',
                $dotId
            );
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'copy_council_from_batch': {
            $targetDotId = trim((string)($body['target_dot_id'] ?? ''));
            $sourceDotId = trim((string)($body['source_dot_id'] ?? ''));
            require_manage_batch($pdo, $user, $targetDotId, true);

            $pdo->beginTransaction();
            $srcStmt = $pdo->prepare('SELECT * FROM tieu_bans WHERE dot_id = :dot ORDER BY thu_tu ASC');
            $srcStmt->execute([':dot' => $sourceDotId]);
            $srcTBs = $srcStmt->fetchAll();

            $gvMap = [];
            foreach ($pdo->query('SELECT * FROM giang_viens')->fetchAll() as $g) {
                $gvMap[$g['id']] = $g;
            }
            $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM tieu_bans WHERE dot_id = :dot');
            $cntStmt->execute([':dot' => $targetDotId]);
            $offset = (int)$cntStmt->fetchColumn();

            foreach ($srcTBs as $idx => $stb) {
                $newTBId = make_id('tb');
                $pdo->prepare(
                    'INSERT INTO tieu_bans (id, dot_id, ten_tieu_ban, ngay_bao_ve, gio_bat_dau, gio_ket_thuc, phong, thu_tu)
                     VALUES (:id, :dot, :ten, :ngay, :gbd, :gkt, :phong, :tt)'
                )->execute([
                    ':id' => $newTBId,
                    ':dot' => $targetDotId,
                    ':ten' => $stb['ten_tieu_ban'],
                    ':ngay' => $stb['ngay_bao_ve'],
                    ':gbd' => $stb['gio_bat_dau'],
                    ':gkt' => $stb['gio_ket_thuc'],
                    ':phong' => $stb['phong'],
                    ':tt' => $offset + $idx + 1,
                ]);
                $mStmt = $pdo->prepare('SELECT * FROM thanh_vien_hds WHERE tieu_ban_id = :tb ORDER BY thu_tu ASC');
                $mStmt->execute([':tb' => $stb['id']]);
                foreach ($mStmt->fetchAll() as $sm) {
                    $gv = $gvMap[$sm['giang_vien_id']] ?? null;
                    $pdo->prepare(
                        'INSERT INTO thanh_vien_hds (id, tieu_ban_id, giang_vien_id, vai_tro, snapshot_hoc_vi, snapshot_ho_ten, snapshot_chuc_vu, thu_tu)
                         VALUES (:id, :tb, :gv, :vt, :hv, :ht, :cv, :tt)'
                    )->execute([
                        ':id' => make_id('tv'),
                        ':tb' => $newTBId,
                        ':gv' => $sm['giang_vien_id'],
                        ':vt' => $sm['vai_tro'],
                        ':hv' => $gv ? $gv['hoc_vi'] : $sm['snapshot_hoc_vi'],
                        ':ht' => $gv ? $gv['ho_ten'] : $sm['snapshot_ho_ten'],
                        ':cv' => $gv ? $gv['chuc_vu'] : $sm['snapshot_chuc_vu'],
                        ':tt' => (int)$sm['thu_tu'],
                    ]);
                }
            }
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'create_group_with_students': {
            $dotId = trim((string)($body['dot_id'] ?? ''));
            $params = isset($body['params']) && is_array($body['params']) ? $body['params'] : [];
            require_manage_batch($pdo, $user, $dotId, true);

            $dot = get_batch_row($pdo, $dotId);
            if (!$dot) {
                json_error('Không tìm thấy đợt báo cáo.', 404);
            }
            $maNhom = trim((string)($params['ma_nhom'] ?? ''));
            $tenDeTai = trim((string)($params['ten_de_tai'] ?? ''));
            $hinhThuc = ($params['hinh_thuc'] ?? 'ca_nhan') === 'nhom' ? 'nhom' : 'ca_nhan';
            $gvhdId = !empty($params['gvhd_id']) ? (string)$params['gvhd_id'] : null;
            $drive = isset($params['link_drive_thu_muc']) ? (string)$params['link_drive_thu_muc'] : null;
            $mssvs = isset($params['mssvs']) && is_array($params['mssvs']) ? $params['mssvs'] : [];
            if ($maNhom === '' || $tenDeTai === '') {
                json_error('Vui lòng nhập mã nhóm và tên đề tài.', 400);
            }

            $pdo->beginTransaction();
            $nhomId = make_id('nh');
            $pdo->prepare(
                'INSERT INTO nhom_de_tais (id, dot_id, ma_nhom, hinh_thuc, ten_de_tai, gvhd_id, link_drive_thu_muc, tu_khoa_json)
                 VALUES (:id, :dot, :ma, :ht, :ten, :gvhd, :drive, \'[]\')'
            )->execute([
                ':id' => $nhomId,
                ':dot' => $dotId,
                ':ma' => $maNhom,
                ':ht' => $hinhThuc,
                ':ten' => $tenDeTai,
                ':gvhd' => $gvhdId,
                ':drive' => $drive,
            ]);
            foreach ($mssvs as $mssvRaw) {
                $mssv = trim((string)$mssvRaw);
                if ($mssv === '') {
                    continue;
                }
                $chk = $pdo->prepare('SELECT id FROM luot_bao_caos WHERE dot_id = :dot AND sinh_vien_mssv = :mssv LIMIT 1');
                $chk->execute([':dot' => $dotId, ':mssv' => $mssv]);
                if ($chk->fetch()) {
                    continue;
                }
                $pdo->prepare(
                    'INSERT INTO luot_bao_caos (id, dot_id, sinh_vien_mssv, nhom_de_tai_id, lan_thu, gvhd_id, ten_de_tai, trang_thai_du_thi)
                     VALUES (:id, :dot, :mssv, :nid, :lan, :gvhd, :ten, \'binh_thuong\')'
                )->execute([
                    ':id' => make_id('lr'),
                    ':dot' => $dotId,
                    ':mssv' => $mssv,
                    ':nid' => $nhomId,
                    ':lan' => count_prior_attempts($pdo, $mssv, $dot['hoc_phan']) + 1,
                    ':gvhd' => $gvhdId,
                    ':ten' => $tenDeTai,
                ]);
            }
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'update_nhom': {
            $nhomId = trim((string)($body['nhom_id'] ?? ''));
            $patch = isset($body['patch']) && is_array($body['patch']) ? $body['patch'] : [];
            $stmt = $pdo->prepare('SELECT * FROM nhom_de_tais WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $nhomId]);
            $nhom = $stmt->fetch();
            if (!$nhom) {
                json_error('Không tìm thấy nhóm đề tài.', 404);
            }
            require_manage_batch($pdo, $user, $nhom['dot_id'], true);

            $sets = [];
            $params = [':id' => $nhomId];
            foreach (['ma_nhom', 'hinh_thuc', 'ten_de_tai', 'gvhd_id', 'tieu_ban_id', 'link_drive_thu_muc', 'link_san_pham', 'ghi_chu_doc_truoc', 'ghi_chu'] as $col) {
                if (array_key_exists($col, $patch)) {
                    $sets[] = "`{$col}` = :{$col}";
                    $params[":{$col}"] = ($patch[$col] === '' && in_array($col, ['gvhd_id', 'tieu_ban_id'], true)) || $patch[$col] === null
                        ? null
                        : (string)$patch[$col];
                }
            }
            if (array_key_exists('thu_tu_bao_ve', $patch)) {
                $sets[] = '`thu_tu_bao_ve` = :thu_tu_bao_ve';
                $params[':thu_tu_bao_ve'] = $patch['thu_tu_bao_ve'] === null ? null : (int)$patch['thu_tu_bao_ve'];
            }
            if (array_key_exists('da_doc_boi_hd', $patch)) {
                $sets[] = '`da_doc_boi_hd` = :da_doc_boi_hd';
                $params[':da_doc_boi_hd'] = $patch['da_doc_boi_hd'] === null ? null : (!empty($patch['da_doc_boi_hd']) ? 1 : 0);
            }
            if (array_key_exists('tu_khoa', $patch) && is_array($patch['tu_khoa'])) {
                $sets[] = '`tu_khoa_json` = :tu_khoa_json';
                $params[':tu_khoa_json'] = json_encode($patch['tu_khoa'], JSON_UNESCAPED_UNICODE);
            }
            if (!$sets) {
                json_response(['ok' => true, 'version_seq' => get_version_seq($pdo)], 200);
            }

            $pdo->beginTransaction();
            $pdo->prepare('UPDATE nhom_de_tais SET ' . implode(', ', $sets) . ' WHERE id = :id')->execute($params);

            $syncSets = [];
            $syncParams = [':nid' => $nhomId];
            if (array_key_exists('tieu_ban_id', $patch)) {
                $syncSets[] = '`tieu_ban_id` = :tb';
                $syncParams[':tb'] = ($patch['tieu_ban_id'] === '' || $patch['tieu_ban_id'] === null) ? null : (string)$patch['tieu_ban_id'];
            }
            if (array_key_exists('gvhd_id', $patch)) {
                $syncSets[] = '`gvhd_id` = :gvhd';
                $syncParams[':gvhd'] = ($patch['gvhd_id'] === '' || $patch['gvhd_id'] === null) ? null : (string)$patch['gvhd_id'];
            }
            if (array_key_exists('ten_de_tai', $patch)) {
                $syncSets[] = '`ten_de_tai` = :ten';
                $syncParams[':ten'] = (string)$patch['ten_de_tai'];
            }
            if ($syncSets) {
                $pdo->prepare('UPDATE luot_bao_caos SET ' . implode(', ', $syncSets) . ' WHERE nhom_de_tai_id = :nid')->execute($syncParams);
            }
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'delete_nhom': {
            $nhomId = trim((string)($body['nhom_id'] ?? ''));
            $stmt = $pdo->prepare('SELECT * FROM nhom_de_tais WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $nhomId]);
            $nhom = $stmt->fetch();
            if (!$nhom) {
                json_error('Không tìm thấy nhóm đề tài.', 404);
            }
            require_manage_batch($pdo, $user, $nhom['dot_id'], true);

            $pdo->beginTransaction();
            $cnt = $pdo->prepare('SELECT COUNT(*) FROM luot_bao_caos WHERE nhom_de_tai_id = :nid');
            $cnt->execute([':nid' => $nhomId]);
            $nLuot = (int)$cnt->fetchColumn();
            $pdo->prepare('DELETE FROM nhom_de_tais WHERE id = :id')->execute([':id' => $nhomId]);
            append_audit_log($pdo, $actor, 'XOA_NHOM', $nhom['ma_nhom'], "Xóa nhóm \"{$nhom['ten_de_tai']}\" và {$nLuot} lượt báo cáo.", $nhom['dot_id']);
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'reassign_student_nhom': {
            $luotId = trim((string)($body['luot_id'] ?? ''));
            $target = trim((string)($body['target_nhom_id'] ?? ''));
            $stmt = $pdo->prepare('SELECT * FROM luot_bao_caos WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $luotId]);
            $luot = $stmt->fetch();
            if (!$luot) {
                json_error('Không tìm thấy lượt báo cáo.', 404);
            }
            require_manage_batch($pdo, $user, $luot['dot_id'], true);

            $oldNhomId = $luot['nhom_de_tai_id'];
            $pdo->beginTransaction();
            if ($target === 'split_new') {
                $destId = make_id('nh');
                $pdo->prepare(
                    'INSERT INTO nhom_de_tais (id, dot_id, ma_nhom, hinh_thuc, ten_de_tai, gvhd_id, tieu_ban_id, tu_khoa_json)
                     VALUES (:id, :dot, :ma, \'ca_nhan\', :ten, :gvhd, :tb, \'[]\')'
                )->execute([
                    ':id' => $destId,
                    ':dot' => $luot['dot_id'],
                    ':ma' => 'CN-' . $luot['sinh_vien_mssv'],
                    ':ten' => $luot['ten_de_tai'],
                    ':gvhd' => $luot['gvhd_id'],
                    ':tb' => $luot['tieu_ban_id'],
                ]);
                $dest = [
                    'id' => $destId,
                    'tieu_ban_id' => $luot['tieu_ban_id'],
                    'gvhd_id' => $luot['gvhd_id'],
                    'ten_de_tai' => $luot['ten_de_tai'],
                ];
            } else {
                $ds = $pdo->prepare('SELECT * FROM nhom_de_tais WHERE id = :id AND dot_id = :dot LIMIT 1');
                $ds->execute([':id' => $target, ':dot' => $luot['dot_id']]);
                $dest = $ds->fetch();
                if (!$dest) {
                    $pdo->rollBack();
                    json_error('Không tìm thấy nhóm đích.', 404);
                }
            }

            $pdo->prepare(
                'UPDATE luot_bao_caos SET nhom_de_tai_id = :nid, tieu_ban_id = :tb, gvhd_id = :gvhd, ten_de_tai = :ten WHERE id = :id'
            )->execute([
                ':nid' => $dest['id'],
                ':tb' => $dest['tieu_ban_id'],
                ':gvhd' => $dest['gvhd_id'],
                ':ten' => $dest['ten_de_tai'],
                ':id' => $luotId,
            ]);

            // Update hinh_thuc on destination group
            $cntDest = $pdo->prepare('SELECT COUNT(*) FROM luot_bao_caos WHERE nhom_de_tai_id = :nid');
            $cntDest->execute([':nid' => $dest['id']]);
            $pdo->prepare('UPDATE nhom_de_tais SET hinh_thuc = :ht WHERE id = :id')->execute([
                ':ht' => ((int)$cntDest->fetchColumn() > 1) ? 'nhom' : 'ca_nhan',
                ':id' => $dest['id'],
            ]);

            // Clean up or update old group
            if ($oldNhomId && $oldNhomId !== $dest['id']) {
                $cntOld = $pdo->prepare('SELECT COUNT(*) FROM luot_bao_caos WHERE nhom_de_tai_id = :nid');
                $cntOld->execute([':nid' => $oldNhomId]);
                $oldRemaining = (int)$cntOld->fetchColumn();
                if ($oldRemaining === 0) {
                    $pdo->prepare('DELETE FROM nhom_de_tais WHERE id = :id')->execute([':id' => $oldNhomId]);
                } else {
                    $pdo->prepare('UPDATE nhom_de_tais SET hinh_thuc = :ht WHERE id = :id')->execute([
                        ':ht' => ($oldRemaining > 1) ? 'nhom' : 'ca_nhan',
                        ':id' => $oldNhomId,
                    ]);
                }
            }

            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'remove_luot_from_batch': {
            $luotId = trim((string)($body['luot_id'] ?? ''));
            $stmt = $pdo->prepare('SELECT * FROM luot_bao_caos WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $luotId]);
            $luot = $stmt->fetch();
            if (!$luot) {
                json_error('Không tìm thấy lượt báo cáo.', 404);
            }
            require_manage_batch($pdo, $user, $luot['dot_id'], true);

            $pdo->beginTransaction();
            $nhomId = $luot['nhom_de_tai_id'];
            $pdo->prepare('DELETE FROM luot_bao_caos WHERE id = :id')->execute([':id' => $luotId]);
            if ($nhomId) {
                $cnt = $pdo->prepare('SELECT COUNT(*) FROM luot_bao_caos WHERE nhom_de_tai_id = :nid');
                $cnt->execute([':nid' => $nhomId]);
                $rem = (int)$cnt->fetchColumn();
                if ($rem === 0) {
                    $pdo->prepare('DELETE FROM nhom_de_tais WHERE id = :id')->execute([':id' => $nhomId]);
                } else {
                    $pdo->prepare('UPDATE nhom_de_tais SET hinh_thuc = :ht WHERE id = :id')->execute([
                        ':ht' => ($rem > 1) ? 'nhom' : 'ca_nhan',
                        ':id' => $nhomId,
                    ]);
                }
            }
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'commit_excel_import': {
            $dotId = trim((string)($body['dot_id'] ?? ''));
            $rows = isset($body['rows']) && is_array($body['rows']) ? $body['rows'] : [];
            require_manage_batch($pdo, $user, $dotId, true);
            $dot = get_batch_row($pdo, $dotId);
            if (!$dot) {
                json_error('Không tìm thấy đợt báo cáo.', 404);
            }
            $validRows = [];
            foreach ($rows as $r) {
                if (is_array($r) && empty($r['errors'])) {
                    $validRows[] = $r;
                }
            }
            if (!$validRows) {
                json_error('Không có dòng hợp lệ để import.', 400);
            }

            $pdo->beginTransaction();
            foreach ($validRows as $r) {
                $mssv = trim((string)($r['mssv'] ?? ''));
                if ($mssv === '') {
                    continue;
                }
                // Upsert student if missing
                $chkSv = $pdo->prepare('SELECT mssv FROM sinh_viens WHERE mssv = :mssv LIMIT 1');
                $chkSv->execute([':mssv' => $mssv]);
                if (!$chkSv->fetch()) {
                    $fullName = trim((string)($r['ho_ten'] ?? $mssv));
                    $parts = preg_split('/\s+/', $fullName);
                    $ten = array_pop($parts) ?: $mssv;
                    $hoDem = implode(' ', $parts);
                    $pdo->prepare(
                        'INSERT INTO sinh_viens (mssv, ho_dem, ten, lop, khoa_hoc, email, sdt)
                         VALUES (:mssv, :hd, :ten, :lop, :kh, :email, \'\')'
                    )->execute([
                        ':mssv' => $mssv,
                        ':hd' => $hoDem,
                        ':ten' => $ten,
                        ':lop' => (string)($r['lop'] ?? 'Mới'),
                        ':kh' => (string)($r['khoa_hoc'] ?? 'K2023'),
                        ':email' => $mssv . '@truong.edu.vn',
                    ]);
                }

                // Find or create nhom
                $maNhom = trim((string)($r['ma_nhom_resolved'] ?? ('CN-' . $mssv)));
                $nhStmt = $pdo->prepare('SELECT * FROM nhom_de_tais WHERE dot_id = :dot AND ma_nhom = :ma LIMIT 1');
                $nhStmt->execute([':dot' => $dotId, ':ma' => $maNhom]);
                $nhom = $nhStmt->fetch();
                $tenDeTai = (string)($r['ten_de_tai'] ?? '');
                $gvhdId = !empty($r['gvhd_id']) ? (string)$r['gvhd_id'] : null;
                $drive = !empty($r['link_drive_thu_muc']) ? (string)$r['link_drive_thu_muc'] : null;
                $dvId = !empty($r['don_vi_thuc_tap_id']) ? (string)$r['don_vi_thuc_tap_id'] : null;

                if (!$nhom) {
                    $nhomId = make_id('nh');
                    $nhomTB = null;
                    $pdo->prepare(
                        'INSERT INTO nhom_de_tais (id, dot_id, ma_nhom, hinh_thuc, ten_de_tai, gvhd_id, link_drive_thu_muc, tu_khoa_json)
                         VALUES (:id, :dot, :ma, :ht, :ten, :gvhd, :drive, \'[]\')'
                    )->execute([
                        ':id' => $nhomId,
                        ':dot' => $dotId,
                        ':ma' => $maNhom,
                        ':ht' => ($r['hinh_thuc'] ?? 'ca_nhan') === 'nhom' ? 'nhom' : 'ca_nhan',
                        ':ten' => $tenDeTai,
                        ':gvhd' => $gvhdId,
                        ':drive' => $drive,
                    ]);
                } else {
                    $nhomId = $nhom['id'];
                    $nhomTB = $nhom['tieu_ban_id'];
                    $pdo->prepare(
                        'UPDATE nhom_de_tais SET ten_de_tai = :ten, gvhd_id = :gvhd, link_drive_thu_muc = :drive WHERE id = :id'
                    )->execute([
                        ':ten' => $tenDeTai !== '' ? $tenDeTai : $nhom['ten_de_tai'],
                        ':gvhd' => $gvhdId ?: $nhom['gvhd_id'],
                        ':drive' => $drive ?: $nhom['link_drive_thu_muc'],
                        ':id' => $nhomId,
                    ]);
                }

                $lStmt = $pdo->prepare('SELECT * FROM luot_bao_caos WHERE dot_id = :dot AND sinh_vien_mssv = :mssv LIMIT 1');
                $lStmt->execute([':dot' => $dotId, ':mssv' => $mssv]);
                $existingLuot = $lStmt->fetch();
                if ($existingLuot) {
                    $pdo->prepare(
                        'UPDATE luot_bao_caos SET nhom_de_tai_id = :nid, gvhd_id = :gvhd, ten_de_tai = :ten, don_vi_thuc_tap_id = :dv WHERE id = :id'
                    )->execute([
                        ':nid' => $nhomId,
                        ':gvhd' => $gvhdId ?: $existingLuot['gvhd_id'],
                        ':ten' => $tenDeTai,
                        ':dv' => $dvId ?: $existingLuot['don_vi_thuc_tap_id'],
                        ':id' => $existingLuot['id'],
                    ]);
                } else {
                    $pdo->prepare(
                        'INSERT INTO luot_bao_caos (id, dot_id, sinh_vien_mssv, nhom_de_tai_id, tieu_ban_id, lan_thu, gvhd_id, ten_de_tai, don_vi_thuc_tap_id, trang_thai_du_thi)
                         VALUES (:id, :dot, :mssv, :nid, :tb, :lan, :gvhd, :ten, :dv, \'binh_thuong\')'
                    )->execute([
                        ':id' => make_id('lr'),
                        ':dot' => $dotId,
                        ':mssv' => $mssv,
                        ':nid' => $nhomId,
                        ':tb' => $nhomTB,
                        ':lan' => count_prior_attempts($pdo, $mssv, $dot['hoc_phan']) + 1,
                        ':gvhd' => $gvhdId,
                        ':ten' => $tenDeTai,
                        ':dv' => $dvId,
                    ]);
                }
            }
            if ($dot['trang_thai'] === 'nhap') {
                $pdo->prepare('UPDATE dot_bao_caos SET trang_thai = \'dang_thuc_hien\' WHERE id = :id')->execute([':id' => $dotId]);
            }
            append_audit_log(
                $pdo,
                $actor,
                'IMPORT_EXCEL',
                $dot['ten_dot'],
                'Import tự gán ' . count($validRows) . ' dòng từ file mẫu Excel.',
                $dotId
            );
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'upsert_pre_defense_note': {
            $nhomId = trim((string)($body['nhom_de_tai_id'] ?? ''));
            $gvId = trim((string)($body['giang_vien_id'] ?? ''));
            $patch = isset($body['patch']) && is_array($body['patch']) ? $body['patch'] : [];

            $stmt = $pdo->prepare('SELECT * FROM nhom_de_tais WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $nhomId]);
            $nhom = $stmt->fetch();
            if (!$nhom) {
                json_error('Không tìm thấy nhóm đề tài.', 404);
            }
            if ($user['role'] === 'lecturer' && $user['giang_vien_id'] !== $gvId) {
                json_error('Bạn chỉ được sửa ghi chú đọc trước của chính mình.', 403);
            }
            $perms = resolve_batch_permissions($pdo, $user, $nhom['dot_id']);
            if (!$perms['isAdmin'] && $nhom['tieu_ban_id'] && !can_edit_subcommittee_notes($perms, $nhom['tieu_ban_id'])) {
                json_error('Bạn không thuộc tiểu ban của nhóm này.', 403);
            }

            $pdo->beginTransaction();
            $chk = $pdo->prepare('SELECT * FROM nhom_doc_truoc_tvs WHERE nhom_de_tai_id = :nid AND giang_vien_id = :gv LIMIT 1');
            $chk->execute([':nid' => $nhomId, ':gv' => $gvId]);
            $existing = $chk->fetch();
            $daDoc = array_key_exists('da_doc', $patch) ? (!empty($patch['da_doc']) ? 1 : 0) : ($existing ? (int)$existing['da_doc'] : 0);
            $ghiChu = array_key_exists('ghi_chu', $patch) ? (string)$patch['ghi_chu'] : ($existing ? $existing['ghi_chu'] : '');
            $uat = now_iso();

            if ($existing) {
                $pdo->prepare(
                    'UPDATE nhom_doc_truoc_tvs SET da_doc = :dd, ghi_chu = :gc, updated_at = :uat WHERE id = :id'
                )->execute([':dd' => $daDoc, ':gc' => $ghiChu, ':uat' => $uat, ':id' => $existing['id']]);
            } else {
                $pdo->prepare(
                    'INSERT INTO nhom_doc_truoc_tvs (id, nhom_de_tai_id, giang_vien_id, da_doc, ghi_chu, updated_at)
                     VALUES (:id, :nid, :gv, :dd, :gc, :uat)'
                )->execute([':id' => make_id('ndt'), ':nid' => $nhomId, ':gv' => $gvId, ':dd' => $daDoc, ':gc' => $ghiChu, ':uat' => $uat]);
            }
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver], 200);
        }

        case 'add_students_to_batch': {
            $dotId = trim((string)($body['dot_id'] ?? ''));
            $mssvs = isset($body['mssvs']) && is_array($body['mssvs']) ? $body['mssvs'] : [];
            require_manage_batch($pdo, $user, $dotId, true);
            $dot = get_batch_row($pdo, $dotId);
            if (!$dot) {
                json_error('Không tìm thấy đợt báo cáo.', 404);
            }

            $pdo->beginTransaction();
            foreach ($mssvs as $mssvRaw) {
                $mssv = trim((string)$mssvRaw);
                if ($mssv === '') {
                    continue;
                }
                $chk = $pdo->prepare('SELECT id FROM luot_bao_caos WHERE dot_id = :dot AND sinh_vien_mssv = :mssv LIMIT 1');
                $chk->execute([':dot' => $dotId, ':mssv' => $mssv]);
                if ($chk->fetch()) {
                    continue;
                }
                $nhomId = make_id('nh');
                $pdo->prepare(
                    'INSERT INTO nhom_de_tais (id, dot_id, ma_nhom, hinh_thuc, ten_de_tai, tu_khoa_json)
                     VALUES (:id, :dot, :ma, \'ca_nhan\', \'(Chưa cập nhật đề tài)\', \'[]\')'
                )->execute([':id' => $nhomId, ':dot' => $dotId, ':ma' => 'CN-' . $mssv]);
                $pdo->prepare(
                    'INSERT INTO luot_bao_caos (id, dot_id, sinh_vien_mssv, nhom_de_tai_id, lan_thu, ten_de_tai, trang_thai_du_thi)
                     VALUES (:id, :dot, :mssv, :nid, :lan, \'(Chưa cập nhật đề tài)\', \'binh_thuong\')'
                )->execute([
                    ':id' => make_id('lr'),
                    ':dot' => $dotId,
                    ':mssv' => $mssv,
                    ':nid' => $nhomId,
                    ':lan' => count_prior_attempts($pdo, $mssv, $dot['hoc_phan']) + 1,
                ]);
            }
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'update_luot': {
            $luotId = trim((string)($body['luot_id'] ?? ''));
            $patch = isset($body['patch']) && is_array($body['patch']) ? $body['patch'] : [];
            $stmt = $pdo->prepare('SELECT * FROM luot_bao_caos WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $luotId]);
            $luot = $stmt->fetch();
            if (!$luot) {
                json_error('Không tìm thấy lượt báo cáo.', 404);
            }
            if (is_batch_locked($pdo, $luot['dot_id'])) {
                json_error('Đợt đã khóa — không thể chỉnh sửa.', 409);
            }
            $perms = resolve_batch_permissions($pdo, $user, $luot['dot_id']);
            $keys = array_keys($patch);
            $onlyQA = count($keys) > 0 && count(array_diff($keys, ['noi_dung_hoi_dap'])) === 0;
            if ($onlyQA) {
                if (!$perms['isAdmin'] && !can_edit_subcommittee_notes($perms, $luot['tieu_ban_id'])) {
                    json_error('Bạn không có quyền ghi biên bản tiểu ban này.', 403);
                }
            } elseif (!$perms['canManageBatch']) {
                json_error('Chỉ Admin hoặc Trưởng Hội đồng mới được sửa trực tiếp trường này.', 403);
            }

            $sets = [];
            $params = [':id' => $luotId];
            foreach (['trang_thai_du_thi', 'dac_cach_loai', 'dac_cach_so_qd', 'noi_dung_hoi_dap', 'ghi_chu', 'ten_de_tai'] as $col) {
                if (array_key_exists($col, $patch)) {
                    $sets[] = "`{$col}` = :{$col}";
                    $params[":{$col}"] = $patch[$col] === null ? null : (string)$patch[$col];
                }
            }
            foreach (['diem_gvhd', 'diem_hd_nhap_tay', 'dac_cach_diem_quy_doi'] as $col) {
                if (array_key_exists($col, $patch)) {
                    $sets[] = "`{$col}` = :{$col}";
                    $params[":{$col}"] = to_nullable_score($patch[$col]);
                }
            }
            if (array_key_exists('chi_tiet_rubric_gvhd', $patch)) {
                $sets[] = '`chi_tiet_rubric_gvhd_json` = :rub';
                $params[':rub'] = is_array($patch['chi_tiet_rubric_gvhd'])
                    ? json_encode($patch['chi_tiet_rubric_gvhd'], JSON_UNESCAPED_UNICODE)
                    : null;
            }
            if (!$sets) {
                json_response(['ok' => true, 'version_seq' => get_version_seq($pdo)], 200);
            }

            $pdo->beginTransaction();
            $pdo->prepare('UPDATE luot_bao_caos SET ' . implode(', ', $sets) . ' WHERE id = :id')->execute($params);
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver], 200);
        }

        case 'apply_score_to_whole_group': {
            $nhomId = trim((string)($body['nhom_id'] ?? ''));
            $srcLuotId = trim((string)($body['source_luot_id'] ?? ''));
            $nStmt = $pdo->prepare('SELECT * FROM nhom_de_tais WHERE id = :id LIMIT 1');
            $nStmt->execute([':id' => $nhomId]);
            $nhom = $nStmt->fetch();
            $sStmt = $pdo->prepare('SELECT * FROM luot_bao_caos WHERE id = :id LIMIT 1');
            $sStmt->execute([':id' => $srcLuotId]);
            $src = $sStmt->fetch();
            if (!$nhom || !$src) {
                json_error('Không tìm thấy nhóm hoặc lượt báo cáo nguồn.', 404);
            }
            if (is_batch_locked($pdo, $nhom['dot_id'])) {
                json_error('Đợt đã khóa.', 409);
            }
            $perms = resolve_batch_permissions($pdo, $user, $nhom['dot_id']);

            $pdo->beginTransaction();
            $tStmt = $pdo->prepare(
                'SELECT * FROM luot_bao_caos WHERE nhom_de_tai_id = :nid AND id <> :src AND trang_thai_du_thi = \'binh_thuong\''
            );
            $tStmt->execute([':nid' => $nhomId, ':src' => $srcLuotId]);
            $targets = $tStmt->fetchAll();

            if ($perms['canManageBatch']) {
                $upd = $pdo->prepare('UPDATE luot_bao_caos SET diem_gvhd = :dg, diem_hd_nhap_tay = :dh WHERE id = :id');
                foreach ($targets as $t) {
                    $upd->execute([':dg' => $src['diem_gvhd'], ':dh' => $src['diem_hd_nhap_tay'], ':id' => $t['id']]);
                }
            }

            $msStmt = $pdo->prepare('SELECT * FROM diem_thanh_vien_hds WHERE luot_id = :lid');
            $msStmt->execute([':lid' => $srcLuotId]);
            $srcScores = $msStmt->fetchAll();
            $uat = now_iso();
            foreach ($srcScores as $sc) {
                if (!can_grade_member_id($pdo, $perms, $nhom['dot_id'], $sc['thanh_vien_id'])) {
                    continue;
                }
                foreach ($targets as $t) {
                    $chk = $pdo->prepare('SELECT id FROM diem_thanh_vien_hds WHERE luot_id = :lid AND thanh_vien_id = :tv LIMIT 1');
                    $chk->execute([':lid' => $t['id'], ':tv' => $sc['thanh_vien_id']]);
                    $ex = $chk->fetch();
                    if ($ex) {
                        $pdo->prepare(
                            'UPDATE diem_thanh_vien_hds SET diem = :diem, chi_tiet_rubric_json = :rub, nguon_nhap = :nguon, updated_at = :uat WHERE id = :id'
                        )->execute([
                            ':diem' => $sc['diem'],
                            ':rub' => $sc['chi_tiet_rubric_json'],
                            ':nguon' => $sc['nguon_nhap'],
                            ':uat' => $uat,
                            ':id' => $ex['id'],
                        ]);
                    } else {
                        $pdo->prepare(
                            'INSERT INTO diem_thanh_vien_hds (id, luot_id, thanh_vien_id, diem, chi_tiet_rubric_json, nhan_xet, nguon_nhap, updated_at)
                             VALUES (:id, :lid, :tv, :diem, :rub, NULL, :nguon, :uat)'
                        )->execute([
                            ':id' => make_id('dtv'),
                            ':lid' => $t['id'],
                            ':tv' => $sc['thanh_vien_id'],
                            ':diem' => $sc['diem'],
                            ':rub' => $sc['chi_tiet_rubric_json'],
                            ':nguon' => $sc['nguon_nhap'],
                            ':uat' => $uat,
                        ]);
                    }
                }
            }
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'set_member_score': {
            $luotId = trim((string)($body['luot_id'] ?? ''));
            $tvId = trim((string)($body['thanh_vien_id'] ?? ''));
            $diem = to_nullable_score($body['diem'] ?? null);
            if ($diem === null) {
                json_error('Vui lòng nhập điểm hợp lệ (0 - 10).', 400);
            }
            $nguon = in_array($body['nguon'] ?? 'thu_ky', ['thu_ky', 'qr_mobile', 'rubric_web'], true)
                ? $body['nguon']
                : 'thu_ky';
            $rubric = isset($body['chi_tiet_rubric']) && is_array($body['chi_tiet_rubric']) ? $body['chi_tiet_rubric'] : null;
            $nhanXet = array_key_exists('nhan_xet', $body) && $body['nhan_xet'] !== null ? (string)$body['nhan_xet'] : null;

            $stmt = $pdo->prepare('SELECT * FROM luot_bao_caos WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $luotId]);
            $luot = $stmt->fetch();
            if (!$luot) {
                json_error('Không tìm thấy lượt báo cáo.', 404);
            }
            if (is_batch_locked($pdo, $luot['dot_id'])) {
                json_error('Đợt đã khóa — không thể chấm điểm.', 409);
            }
            $perms = resolve_batch_permissions($pdo, $user, $luot['dot_id']);
            if (!can_grade_member_id($pdo, $perms, $luot['dot_id'], $tvId)) {
                json_error('Bạn không có quyền chấm hoặc sửa điểm của thành viên hội đồng khác.', 403);
            }

            $pdo->beginTransaction();
            $chk = $pdo->prepare('SELECT * FROM diem_thanh_vien_hds WHERE luot_id = :lid AND thanh_vien_id = :tv LIMIT 1');
            $chk->execute([':lid' => $luotId, ':tv' => $tvId]);
            $ex = $chk->fetch();
            $uat = now_iso();
            if ($ex) {
                $pdo->prepare(
                    'UPDATE diem_thanh_vien_hds SET diem = :diem, nguon_nhap = :nguon, chi_tiet_rubric_json = :rub, nhan_xet = :nx, updated_at = :uat WHERE id = :id'
                )->execute([
                    ':diem' => $diem,
                    ':nguon' => $nguon,
                    ':rub' => $rubric !== null ? json_encode($rubric, JSON_UNESCAPED_UNICODE) : $ex['chi_tiet_rubric_json'],
                    ':nx' => $nhanXet !== null ? $nhanXet : $ex['nhan_xet'],
                    ':uat' => $uat,
                    ':id' => $ex['id'],
                ]);
            } else {
                $pdo->prepare(
                    'INSERT INTO diem_thanh_vien_hds (id, luot_id, thanh_vien_id, diem, chi_tiet_rubric_json, nhan_xet, nguon_nhap, updated_at)
                     VALUES (:id, :lid, :tv, :diem, :rub, :nx, :nguon, :uat)'
                )->execute([
                    ':id' => make_id('dtv'),
                    ':lid' => $luotId,
                    ':tv' => $tvId,
                    ':diem' => $diem,
                    ':rub' => $rubric !== null ? json_encode($rubric, JSON_UNESCAPED_UNICODE) : null,
                    ':nx' => $nhanXet,
                    ':nguon' => $nguon,
                    ':uat' => $uat,
                ]);
            }
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'remove_member_score': {
            $luotId = trim((string)($body['luot_id'] ?? ''));
            $tvId = trim((string)($body['thanh_vien_id'] ?? ''));
            $stmt = $pdo->prepare('SELECT * FROM luot_bao_caos WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $luotId]);
            $luot = $stmt->fetch();
            if (!$luot) {
                json_error('Không tìm thấy lượt báo cáo.', 404);
            }
            if (is_batch_locked($pdo, $luot['dot_id'])) {
                json_error('Đợt đã khóa — không thể xóa điểm.', 409);
            }
            $perms = resolve_batch_permissions($pdo, $user, $luot['dot_id']);
            if (!can_grade_member_id($pdo, $perms, $luot['dot_id'], $tvId)) {
                json_error('Bạn không có quyền xóa điểm của thành viên hội đồng khác.', 403);
            }
            $pdo->beginTransaction();
            $pdo->prepare('DELETE FROM diem_thanh_vien_hds WHERE luot_id = :lid AND thanh_vien_id = :tv')
                ->execute([':lid' => $luotId, ':tv' => $tvId]);
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response(['ok' => true, 'version_seq' => $ver, 'state' => load_app_state($pdo, $user)], 200);
        }

        case 'bulk_apply_exemption': {
            $dotId = trim((string)($body['dot_id'] ?? ''));
            $entries = isset($body['entries']) && is_array($body['entries']) ? $body['entries'] : [];
            require_manage_batch($pdo, $user, $dotId, true);
            $dot = get_batch_row($pdo, $dotId);

            $pdo->beginTransaction();
            $updated = 0;
            $missing = [];
            foreach ($entries as $e) {
                $mssv = trim((string)($e['mssv'] ?? ''));
                $diem = to_nullable_score($e['diem'] ?? null);
                $soQd = trim((string)($e['so_qd'] ?? ''));
                $loai = trim((string)($e['loai'] ?? ''));
                if ($mssv === '') {
                    continue;
                }
                $chk = $pdo->prepare('SELECT id, dac_cach_loai FROM luot_bao_caos WHERE dot_id = :dot AND sinh_vien_mssv = :mssv LIMIT 1');
                $chk->execute([':dot' => $dotId, ':mssv' => $mssv]);
                $row = $chk->fetch();
                if (!$row) {
                    $missing[] = $mssv;
                    continue;
                }
                $pdo->prepare(
                    'UPDATE luot_bao_caos SET trang_thai_du_thi = \'dac_cach\', dac_cach_diem_quy_doi = :diem, dac_cach_so_qd = :sqd, dac_cach_loai = :loai WHERE id = :id'
                )->execute([
                    ':diem' => $diem,
                    ':sqd' => $soQd,
                    ':loai' => $loai !== '' ? $loai : ($row['dac_cach_loai'] ?: 'Đặc cách thành tích'),
                    ':id' => $row['id'],
                ]);
                $updated++;
            }
            append_audit_log(
                $pdo,
                $actor,
                'CAP_NHAT_DAC_CACH',
                $dot ? $dot['ten_dot'] : $dotId,
                "Áp dụng đặc cách hàng loạt cho {$updated} sinh viên.",
                $dotId
            );
            $ver = bump_version_seq($pdo);
            $pdo->commit();
            json_response([
                'ok' => true,
                'updated' => $updated,
                'missing' => $missing,
                'version_seq' => $ver,
                'state' => load_app_state($pdo, $user),
            ], 200);
        }

        default:
            return false;
    }
    return true;
}
