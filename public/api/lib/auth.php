<?php
if (!defined('TT_TN_API')) {
    http_response_code(403);
    exit;
}

function init_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $isHttps = (
        (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ||
        (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https') ||
        (isset($_SERVER['SERVER_PORT']) && (int)$_SERVER['SERVER_PORT'] === 443)
    );
    session_name('TT_TN_SESSID');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'domain' => '',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function get_csrf_token(): string {
    init_session();
    if (empty($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function require_csrf(): void {
    $expected = get_csrf_token();
    $provided = isset($_SERVER['HTTP_X_CSRF_TOKEN']) ? (string)$_SERVER['HTTP_X_CSRF_TOKEN'] : '';
    if ($provided === '' || !hash_equals($expected, $provided)) {
        json_error('Phiên làm việc không hợp lệ (CSRF). Vui lòng tải lại trang.', 403);
    }
}

function format_auth_user(array $row): array {
    return [
        'id' => $row['id'],
        'email' => $row['email'],
        'role' => $row['role'],
        'giang_vien_id' => $row['giang_vien_id'] ?: null,
        'full_name' => $row['full_name'],
        'must_change_password' => (bool)$row['must_change_password'],
    ];
}

function get_auth_user(PDO $pdo): ?array {
    init_session();
    if (empty($_SESSION['user_id']) || !is_string($_SESSION['user_id'])) {
        return null;
    }
    $stmt = $pdo->prepare(
        'SELECT id, email, role, giang_vien_id, full_name, must_change_password, is_active
         FROM users WHERE id = :id LIMIT 1'
    );
    $stmt->execute([':id' => $_SESSION['user_id']]);
    $row = $stmt->fetch();
    if (!$row || !(bool)$row['is_active']) {
        $_SESSION = [];
        session_destroy();
        return null;
    }
    return $row;
}

function require_auth(PDO $pdo): array {
    $user = get_auth_user($pdo);
    if (!$user) {
        json_error('Vui lòng đăng nhập để tiếp tục.', 401);
    }
    return $user;
}

function handle_auth_me(PDO $pdo): void {
    $user = get_auth_user($pdo);
    $csrf = get_csrf_token();
    if (!$user) {
        json_response([
            'ok' => true,
            'authenticated' => false,
            'user' => null,
            'csrf_token' => $csrf,
        ], 200);
    }
    json_response([
        'ok' => true,
        'authenticated' => true,
        'user' => format_auth_user($user),
        'csrf_token' => $csrf,
    ], 200);
}

function handle_auth_login(PDO $pdo, array $body): void {
    init_session();
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $password = (string)($body['password'] ?? '');

    if ($email === '' || $password === '') {
        json_error('Vui lòng nhập đầy đủ email và mật khẩu.', 400);
    }

    $stmt = $pdo->prepare('SELECT * FROM users WHERE LOWER(email) = :email LIMIT 1');
    $stmt->execute([':email' => $email]);
    $row = $stmt->fetch();

    if (!$row || !password_verify($password, $row['password_hash'])) {
        json_error('Email hoặc mật khẩu không đúng.', 401);
    }
    if (!(bool)$row['is_active']) {
        json_error('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Admin.', 403);
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = $row['id'];
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));

    $upd = $pdo->prepare('UPDATE users SET last_login_at = NOW() WHERE id = :id');
    $upd->execute([':id' => $row['id']]);

    append_audit_log(
        $pdo,
        $row['email'],
        'DANG_NHAP',
        $row['full_name'],
        'Đăng nhập hệ thống thành công.'
    );

    json_response([
        'ok' => true,
        'authenticated' => true,
        'user' => format_auth_user($row),
        'csrf_token' => $_SESSION['csrf_token'],
    ], 200);
}

function handle_auth_logout(PDO $pdo): void {
    init_session();
    $user = get_auth_user($pdo);
    if ($user) {
        append_audit_log($pdo, $user['email'], 'DANG_XUAT', $user['full_name'], 'Đăng xuất hệ thống.');
    }
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params['path'],
            $params['domain'],
            $params['secure'],
            $params['httponly']
        );
    }
    session_destroy();
    json_response(['ok' => true], 200);
}

function handle_auth_change_password(PDO $pdo, array $user, array $body): void {
    $currentPassword = (string)($body['current_password'] ?? '');
    $newPassword = (string)($body['new_password'] ?? '');

    if ($currentPassword === '' || $newPassword === '') {
        json_error('Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới.', 400);
    }
    if (strlen($newPassword) < 6) {
        json_error('Mật khẩu mới phải có ít nhất 6 ký tự.', 400);
    }

    $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => $user['id']]);
    $row = $stmt->fetch();
    if (!$row || !password_verify($currentPassword, $row['password_hash'])) {
        json_error('Mật khẩu hiện tại không đúng.', 400);
    }

    $hash = password_hash($newPassword, PASSWORD_BCRYPT);
    $upd = $pdo->prepare('UPDATE users SET password_hash = :hash, must_change_password = 0 WHERE id = :id');
    $upd->execute([':hash' => $hash, ':id' => $user['id']]);

    append_audit_log($pdo, $user['email'], 'DOI_MAT_KHAU', $user['full_name'], 'Người dùng tự đổi mật khẩu.');

    json_response(['ok' => true, 'must_change_password' => false], 200);
}

function load_user_accounts(PDO $pdo): array {
    $stmt = $pdo->query(
        'SELECT giang_vien_id, email, role, is_active, must_change_password, last_login_at
         FROM users ORDER BY role ASC, email ASC'
    );
    $rows = $stmt->fetchAll();
    $out = [];
    foreach ($rows as $r) {
        $out[] = [
            'giang_vien_id' => $r['giang_vien_id'] ?: null,
            'email' => $r['email'],
            'role' => $r['role'],
            'is_active' => (bool)$r['is_active'],
            'must_change_password' => (bool)$r['must_change_password'],
            'last_login_at' => $r['last_login_at'] ?: null,
        ];
    }
    return $out;
}

function handle_admin_create_lecturer_account(PDO $pdo, array $user, array $body): void {
    require_admin($user);

    $maGv = trim((string)($body['ma_gv'] ?? ''));
    $hocVi = trim((string)($body['hoc_vi'] ?? ''));
    $hoTen = trim((string)($body['ho_ten'] ?? ''));
    $chucVu = trim((string)($body['chuc_vu'] ?? 'Giảng viên'));
    $donVi = trim((string)($body['don_vi'] ?? ''));
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $sdt = trim((string)($body['sdt'] ?? ''));
    $hanMuc = isset($body['han_muc_sv']) ? max(1, (int)$body['han_muc_sv']) : 10;
    $coTheTruongTB = !empty($body['co_the_lam_truong_tb']) ? 1 : 0;
    $coTheThuKy = !empty($body['co_the_lam_thu_ky']) ? 1 : 0;
    $password = (string)($body['password'] ?? '');

    if ($maGv === '' || $hoTen === '' || $email === '') {
        json_error('Vui lòng nhập đầy đủ Mã GV, Họ tên và Email.', 400);
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        json_error('Email không đúng định dạng.', 400);
    }
    if (strlen($password) < 6) {
        json_error('Mật khẩu khởi tạo phải có ít nhất 6 ký tự.', 400);
    }

    $pdo->beginTransaction();
    try {
        $chkEmail = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = :email LIMIT 1');
        $chkEmail->execute([':email' => $email]);
        if ($chkEmail->fetch()) {
            $pdo->rollBack();
            json_error('Email này đã có tài khoản đăng nhập.', 409);
        }

        $chkMa = $pdo->prepare('SELECT id FROM giang_viens WHERE ma_gv = :ma OR LOWER(email) = :email LIMIT 1');
        $chkMa->execute([':ma' => $maGv, ':email' => $email]);
        if ($chkMa->fetch()) {
            $pdo->rollBack();
            json_error('Mã GV hoặc Email đã tồn tại trong danh mục giảng viên.', 409);
        }

        $gvId = make_id('gv');
        $insGv = $pdo->prepare(
            'INSERT INTO giang_viens (id, ma_gv, hoc_vi, ho_ten, chuc_vu, don_vi, email, sdt, han_muc_sv, co_the_lam_truong_tb, co_the_lam_thu_ky, dang_hoat_dong)
             VALUES (:id, :ma_gv, :hoc_vi, :ho_ten, :chuc_vu, :don_vi, :email, :sdt, :han_muc, :truong, :thuky, 1)'
        );
        $insGv->execute([
            ':id' => $gvId,
            ':ma_gv' => $maGv,
            ':hoc_vi' => $hocVi,
            ':ho_ten' => $hoTen,
            ':chuc_vu' => $chucVu,
            ':don_vi' => $donVi,
            ':email' => $email,
            ':sdt' => $sdt !== '' ? $sdt : null,
            ':han_muc' => $hanMuc,
            ':truong' => $coTheTruongTB,
            ':thuky' => $coTheThuKy,
        ]);

        $fullName = format_gv_name(['hoc_vi' => $hocVi, 'ho_ten' => $hoTen]);
        $insUser = $pdo->prepare(
            'INSERT INTO users (id, email, password_hash, role, giang_vien_id, full_name, must_change_password, is_active)
             VALUES (:id, :email, :hash, \'lecturer\', :gv_id, :full_name, 1, 1)'
        );
        $insUser->execute([
            ':id' => make_id('usr'),
            ':email' => $email,
            ':hash' => password_hash($password, PASSWORD_BCRYPT),
            ':gv_id' => $gvId,
            ':full_name' => $fullName,
        ]);

        append_audit_log(
            $pdo,
            $user['email'],
            'TAO_TK_GV',
            $fullName,
            "Thêm giảng viên {$maGv} và cấp tài khoản {$email}."
        );
        $ver = bump_version_seq($pdo);
        $pdo->commit();

        json_response([
            'ok' => true,
            'version_seq' => $ver,
            'state' => load_app_state($pdo, $user),
            'user_accounts' => load_user_accounts($pdo),
        ], 200);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function handle_admin_reset_password(PDO $pdo, array $user, array $body): void {
    require_admin($user);

    $gvId = trim((string)($body['giang_vien_id'] ?? ''));
    $newPassword = (string)($body['new_password'] ?? '');
    if ($gvId === '') {
        json_error('Thiếu mã giảng viên.', 400);
    }
    if (strlen($newPassword) < 6) {
        json_error('Mật khẩu mới phải có ít nhất 6 ký tự.', 400);
    }

    $stmt = $pdo->prepare('SELECT id, email, full_name FROM users WHERE giang_vien_id = :gv_id LIMIT 1');
    $stmt->execute([':gv_id' => $gvId]);
    $target = $stmt->fetch();

    if (!$target) {
        // Create account on demand if lecturer existed without a user row
        $gvStmt = $pdo->prepare('SELECT * FROM giang_viens WHERE id = :id LIMIT 1');
        $gvStmt->execute([':id' => $gvId]);
        $gv = $gvStmt->fetch();
        if (!$gv) {
            json_error('Không tìm thấy giảng viên.', 404);
        }
        $fullName = format_gv_name($gv);
        $ins = $pdo->prepare(
            'INSERT INTO users (id, email, password_hash, role, giang_vien_id, full_name, must_change_password, is_active)
             VALUES (:id, :email, :hash, \'lecturer\', :gv_id, :full_name, 1, 1)'
        );
        $ins->execute([
            ':id' => make_id('usr'),
            ':email' => strtolower($gv['email']),
            ':hash' => password_hash($newPassword, PASSWORD_BCRYPT),
            ':gv_id' => $gvId,
            ':full_name' => $fullName,
        ]);
        append_audit_log($pdo, $user['email'], 'CAP_TK_GV', $fullName, "Cấp tài khoản đăng nhập {$gv['email']}.");
    } else {
        $upd = $pdo->prepare('UPDATE users SET password_hash = :hash, must_change_password = 1 WHERE id = :id');
        $upd->execute([':hash' => password_hash($newPassword, PASSWORD_BCRYPT), ':id' => $target['id']]);
        append_audit_log($pdo, $user['email'], 'DAT_LAI_MK', $target['full_name'], "Admin đặt lại mật khẩu cho {$target['email']}.");
    }

    $ver = bump_version_seq($pdo);
    json_response([
        'ok' => true,
        'version_seq' => $ver,
        'user_accounts' => load_user_accounts($pdo),
    ], 200);
}

function handle_admin_toggle_user(PDO $pdo, array $user, array $body): void {
    require_admin($user);

    $gvId = trim((string)($body['giang_vien_id'] ?? ''));
    $isActive = !empty($body['is_active']) ? 1 : 0;
    if ($gvId === '') {
        json_error('Thiếu mã giảng viên.', 400);
    }

    $stmt = $pdo->prepare('SELECT id, email, full_name FROM users WHERE giang_vien_id = :gv_id LIMIT 1');
    $stmt->execute([':gv_id' => $gvId]);
    $target = $stmt->fetch();
    if (!$target) {
        json_error('Giảng viên này chưa có tài khoản đăng nhập.', 404);
    }

    $upd = $pdo->prepare('UPDATE users SET is_active = :active WHERE id = :id');
    $upd->execute([':active' => $isActive, ':id' => $target['id']]);

    append_audit_log(
        $pdo,
        $user['email'],
        $isActive ? 'MO_KHOA_TK' : 'KHOA_TK',
        $target['full_name'],
        ($isActive ? 'Mở khóa' : 'Khóa') . " tài khoản đăng nhập {$target['email']}."
    );
    $ver = bump_version_seq($pdo);

    json_response([
        'ok' => true,
        'version_seq' => $ver,
        'user_accounts' => load_user_accounts($pdo),
    ], 200);
}
