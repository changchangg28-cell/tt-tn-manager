<?php
define('TT_TN_API', true);

require_once __DIR__ . '/lib/db.php';
require_once __DIR__ . '/lib/rbac.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/state.php';
require_once __DIR__ . '/lib/mutations.php';

set_exception_handler(function (Throwable $e): void {
    error_log('[TT_TN_API] ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
    json_error('Đã xảy ra lỗi máy chủ. Vui lòng thử lại sau.', 500);
});

$configPath = __DIR__ . '/config.php';
if (!is_file($configPath)) {
    json_error('Máy chủ chưa được cấu hình cơ sở dữ liệu (thiếu config.php).', 500);
}
$cfg = require $configPath;
$pdo = get_pdo($cfg);

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$action = isset($_GET['action']) ? trim((string)$_GET['action']) : '';

if ($method === 'GET') {
    switch ($action) {
        case 'auth_me':
            handle_auth_me($pdo);
            break;

        case 'version': {
            require_auth($pdo);
            json_response([
                'ok' => true,
                'version_seq' => get_version_seq($pdo),
            ], 200);
            break;
        }

        case 'bootstrap': {
            $user = require_auth($pdo);
            $resp = [
                'ok' => true,
                'version_seq' => get_version_seq($pdo),
                'user' => format_auth_user($user),
                'csrf_token' => get_csrf_token(),
                'state' => load_app_state($pdo, $user),
                'user_accounts' => $user['role'] === 'admin' ? load_user_accounts($pdo) : [],
            ];
            json_response($resp, 200);
            break;
        }

        default:
            json_error('Hành động không tồn tại.', 404);
    }
    exit;
}

if ($method === 'POST') {
    $body = read_json_body();

    // Login initializes/rotates session CSRF, so allow without prior CSRF header
    if ($action === 'auth_login') {
        handle_auth_login($pdo, $body);
        exit;
    }

    require_csrf();

    if ($action === 'auth_logout') {
        handle_auth_logout($pdo);
        exit;
    }

    $user = require_auth($pdo);

    switch ($action) {
        case 'auth_change_password':
            handle_auth_change_password($pdo, $user, $body);
            exit;
        case 'admin_create_lecturer_account':
            handle_admin_create_lecturer_account($pdo, $user, $body);
            exit;
        case 'admin_reset_password':
            handle_admin_reset_password($pdo, $user, $body);
            exit;
        case 'admin_toggle_user':
            handle_admin_toggle_user($pdo, $user, $body);
            exit;
    }

    $handled = dispatch_mutation($action, $pdo, $user, $body);
    if (!$handled) {
        json_error('Hành động không tồn tại.', 404);
    }
    exit;
}

json_error('Phương thức HTTP không được hỗ trợ.', 405);
