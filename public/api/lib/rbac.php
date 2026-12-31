<?php
if (!defined('TT_TN_API')) {
    http_response_code(403);
    exit;
}

function default_permission_matrix(): array {
    return [
        'truong_hoi_dong' => [
            'xuat_file_diem' => true,
            'xuat_quyet_dinh' => true,
            'nhap_ho_diem_tb' => true,
            'quan_ly_dot' => true,
            'khoa_dot' => true,
        ],
        'truong_tieu_ban' => [
            'xuat_file_diem' => true,
            'xuat_quyet_dinh' => false,
            'nhap_ho_diem_tb' => false,
            'quan_ly_dot' => false,
            'khoa_dot' => false,
        ],
        'thu_ky' => [
            'xuat_file_diem' => true,
            'xuat_quyet_dinh' => false,
            'nhap_ho_diem_tb' => true,
            'quan_ly_dot' => false,
            'khoa_dot' => false,
        ],
        'thanh_vien' => [
            'xuat_file_diem' => false,
            'xuat_quyet_dinh' => false,
            'nhap_ho_diem_tb' => false,
            'quan_ly_dot' => false,
            'khoa_dot' => false,
        ],
    ];
}

function normalize_permission_matrix($input): array {
    $defaults = default_permission_matrix();
    if (!is_array($input)) {
        return $defaults;
    }
    $out = [];
    foreach ($defaults as $role => $defSet) {
        $src = isset($input[$role]) && is_array($input[$role]) ? $input[$role] : [];
        $roleOut = [];
        foreach ($defSet as $key => $defVal) {
            $roleOut[$key] = array_key_exists($key, $src) ? (bool)$src[$key] : $defVal;
        }
        $out[$role] = $roleOut;
    }
    return $out;
}

function role_key_for_vai_tro(string $vaiTro): string {
    if ($vaiTro === 'truong_tieu_ban') {
        return 'truong_tieu_ban';
    }
    if ($vaiTro === 'thu_ky') {
        return 'thu_ky';
    }
    return 'thanh_vien';
}

function get_batch_row(PDO $pdo, string $dotId): ?array {
    $stmt = $pdo->prepare('SELECT * FROM dot_bao_caos WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => $dotId]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function is_batch_locked(PDO $pdo, string $dotId): bool {
    $dot = get_batch_row($pdo, $dotId);
    return $dot !== null && $dot['trang_thai'] === 'da_khoa';
}

function resolve_batch_permissions(PDO $pdo, array $user, string $dotId): array {
    $isAdmin = ($user['role'] === 'admin');
    if ($isAdmin) {
        return [
            'isAdmin' => true,
            'isTruongHoiDong' => false,
            'gvId' => null,
            'mySeats' => [],
            'myTBIds' => [],
            'canManageBatch' => true,
            'canLockBatch' => true,
            'canUnlockBatch' => true,
            'canEditNotesAll' => true,
            'matrix' => normalize_permission_matrix(load_cai_dat($pdo)['phan_quyen'] ?? null),
        ];
    }

    $gvId = $user['giang_vien_id'];
    $dot = get_batch_row($pdo, $dotId);
    $settings = load_cai_dat($pdo);
    $matrix = normalize_permission_matrix($settings['phan_quyen'] ?? null);

    if (!$dot || !$gvId) {
        return [
            'isAdmin' => false,
            'isTruongHoiDong' => false,
            'gvId' => $gvId,
            'mySeats' => [],
            'myTBIds' => [],
            'canManageBatch' => false,
            'canLockBatch' => false,
            'canUnlockBatch' => false,
            'canEditNotesAll' => false,
            'matrix' => $matrix,
        ];
    }

    $isTruongHD = ($dot['truong_hoi_dong_id'] === $gvId);
    $stmt = $pdo->prepare(
        'SELECT tv.id, tv.tieu_ban_id, tv.giang_vien_id, tv.vai_tro
         FROM thanh_vien_hds tv
         INNER JOIN tieu_bans tb ON tb.id = tv.tieu_ban_id
         WHERE tb.dot_id = :dot_id AND tv.giang_vien_id = :gv_id'
    );
    $stmt->execute([':dot_id' => $dotId, ':gv_id' => $gvId]);
    $mySeats = $stmt->fetchAll();
    $myTBIds = [];
    foreach ($mySeats as $s) {
        $myTBIds[$s['tieu_ban_id']] = true;
    }

    return [
        'isAdmin' => false,
        'isTruongHoiDong' => $isTruongHD,
        'gvId' => $gvId,
        'mySeats' => $mySeats,
        'myTBIds' => $myTBIds,
        'canManageBatch' => $isTruongHD && !empty($matrix['truong_hoi_dong']['quan_ly_dot']),
        'canLockBatch' => $isTruongHD && !empty($matrix['truong_hoi_dong']['khoa_dot']),
        'canUnlockBatch' => false,
        'canEditNotesAll' => $isTruongHD,
        'matrix' => $matrix,
    ];
}

function can_grade_member_id(PDO $pdo, array $perms, string $dotId, string $thanhVienId): bool {
    if ($perms['isAdmin']) {
        return true;
    }
    $stmt = $pdo->prepare(
        'SELECT tv.id, tv.tieu_ban_id, tv.giang_vien_id, tv.vai_tro, tb.dot_id
         FROM thanh_vien_hds tv
         INNER JOIN tieu_bans tb ON tb.id = tv.tieu_ban_id
         WHERE tv.id = :id LIMIT 1'
    );
    $stmt->execute([':id' => $thanhVienId]);
    $target = $stmt->fetch();
    if (!$target || $target['dot_id'] !== $dotId) {
        return false;
    }
    if ($perms['gvId'] && $target['giang_vien_id'] === $perms['gvId']) {
        return true;
    }
    if ($perms['isTruongHoiDong'] && !empty($perms['matrix']['truong_hoi_dong']['nhap_ho_diem_tb'])) {
        return true;
    }
    foreach ($perms['mySeats'] as $seat) {
        if ($seat['tieu_ban_id'] === $target['tieu_ban_id']) {
            $roleKey = role_key_for_vai_tro($seat['vai_tro']);
            if (!empty($perms['matrix'][$roleKey]['nhap_ho_diem_tb'])) {
                return true;
            }
        }
    }
    return false;
}

function can_edit_subcommittee_notes(array $perms, ?string $tieuBanId): bool {
    if ($perms['isAdmin'] || $perms['isTruongHoiDong']) {
        return true;
    }
    if (!$tieuBanId) {
        return false;
    }
    return !empty($perms['myTBIds'][$tieuBanId]);
}

function can_create_batch(PDO $pdo, array $user): bool {
    if ($user['role'] === 'admin') {
        return true;
    }
    if (!$user['giang_vien_id']) {
        return false;
    }
    $settings = load_cai_dat($pdo);
    $matrix = normalize_permission_matrix($settings['phan_quyen'] ?? null);
    if (empty($matrix['truong_hoi_dong']['quan_ly_dot'])) {
        return false;
    }
    $stmt = $pdo->prepare('SELECT COUNT(*) FROM dot_bao_caos WHERE truong_hoi_dong_id = :gv_id');
    $stmt->execute([':gv_id' => $user['giang_vien_id']]);
    return ((int)$stmt->fetchColumn()) > 0;
}

function require_admin(array $user): void {
    if ($user['role'] !== 'admin') {
        json_error('Chỉ Admin hệ thống mới có quyền thực hiện thao tác này.', 403);
    }
}

function require_manage_batch(PDO $pdo, array $user, string $dotId, bool $checkLock = true): array {
    $perms = resolve_batch_permissions($pdo, $user, $dotId);
    if (!$perms['canManageBatch']) {
        json_error('Bạn không có quyền chỉnh sửa đợt báo cáo này.', 403);
    }
    if ($checkLock && is_batch_locked($pdo, $dotId)) {
        json_error('Đợt đã khóa — không thể chỉnh sửa.', 409);
    }
    return $perms;
}
