<?php
if (!defined('TT_TN_API')) {
    http_response_code(403);
    exit;
}

function get_pdo(array $cfg): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $host = isset($cfg['db_host']) ? $cfg['db_host'] : 'localhost';
    $name = isset($cfg['db_name']) ? $cfg['db_name'] : '';
    $user = isset($cfg['db_user']) ? $cfg['db_user'] : '';
    $pass = isset($cfg['db_pass']) ? $cfg['db_pass'] : '';

    $dsn = "mysql:host={$host};dbname={$name};charset=utf8mb4";
    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    return $pdo;
}

function json_response($data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-cache, no-store, must-revalidate');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_error(string $message, int $status = 400): void {
    json_response(['ok' => false, 'error' => $message], $status);
}

function read_json_body(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        json_error('Dữ liệu JSON gửi lên không hợp lệ.', 400);
    }
    return $decoded;
}

function make_id(string $prefix): string {
    try {
        $rand = bin2hex(random_bytes(5));
    } catch (Throwable $e) {
        $rand = substr(md5(uniqid((string)mt_rand(), true)), 0, 10);
    }
    return $prefix . '-' . base_convert((string)time(), 10, 36) . '-' . $rand;
}

function valid_client_id($id, string $prefix): string {
    if (is_string($id) && preg_match('/^[a-zA-Z0-9_-]{3,64}$/', $id)) {
        return $id;
    }
    return make_id($prefix);
}

function now_iso(): string {
    return gmdate('Y-m-d\TH:i:s.000\Z');
}

function to_nullable_float($val): ?float {
    if ($val === null || $val === '') {
        return null;
    }
    if (!is_numeric($val)) {
        return null;
    }
    return (float)$val;
}

function to_nullable_string($val): ?string {
    if ($val === null) {
        return null;
    }
    $s = (string)$val;
    return $s;
}

function to_nullable_score($val): ?float {
    if ($val === null || $val === '') {
        return null;
    }
    if (!is_numeric($val)) {
        json_error('Điểm số không hợp lệ.', 400);
    }
    $f = round((float)$val, 2);
    if ($f < 0 || $f > 10) {
        json_error('Điểm phải nằm trong khoảng từ 0 đến 10.', 400);
    }
    return $f;
}

function get_version_seq(PDO $pdo): int {
    $stmt = $pdo->query('SELECT version_seq FROM cai_dat WHERE id = 1 LIMIT 1');
    $row = $stmt->fetch();
    return $row ? (int)$row['version_seq'] : 1;
}

function bump_version_seq(PDO $pdo): int {
    $pdo->exec('UPDATE cai_dat SET version_seq = version_seq + 1, updated_at = NOW() WHERE id = 1');
    return get_version_seq($pdo);
}

function append_audit_log(
    PDO $pdo,
    string $actor,
    string $hanhDong,
    string $doiTuong,
    string $chiTiet,
    ?string $dotId = null,
    ?string $lyDo = null
): void {
    $stmt = $pdo->prepare(
        'INSERT INTO audit_logs (id, thoi_gian, actor, hanh_dong, doi_tuong, dot_id, chi_tiet, ly_do)
         VALUES (:id, :thoi_gian, :actor, :hanh_dong, :doi_tuong, :dot_id, :chi_tiet, :ly_do)'
    );
    $stmt->execute([
        ':id' => make_id('log'),
        ':thoi_gian' => now_iso(),
        ':actor' => $actor,
        ':hanh_dong' => $hanhDong,
        ':doi_tuong' => $doiTuong,
        ':dot_id' => $dotId,
        ':chi_tiet' => $chiTiet,
        ':ly_do' => $lyDo,
    ]);
}

function format_gv_name(?array $gv): string {
    if (!$gv) {
        return '—';
    }
    $hocVi = trim((string)($gv['hoc_vi'] ?? ''));
    $hoTen = trim((string)($gv['ho_ten'] ?? ''));
    if ($hocVi !== '') {
        return str_replace('..', '.', $hocVi . '. ' . $hoTen);
    }
    return $hoTen;
}
