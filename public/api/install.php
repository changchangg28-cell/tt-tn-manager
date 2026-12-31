<?php
define('TT_TN_API', true);

require_once __DIR__ . '/lib/db.php';
require_once __DIR__ . '/lib/rbac.php';
require_once __DIR__ . '/lib/state.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-cache, no-store, must-revalidate');

$configPath = __DIR__ . '/config.php';
if (!is_file($configPath)) {
    json_error('Missing api/config.php', 500);
}
$cfg = require $configPath;
$expectedToken = (string)($cfg['install_token'] ?? '');
$providedToken = isset($_GET['token']) ? (string)$_GET['token'] : '';

if ($expectedToken === '' || $providedToken === '' || !hash_equals($expectedToken, $providedToken)) {
    json_error('Unauthorized install token.', 403);
}

try {
    $pdo = get_pdo($cfg);

    $schemaPath = __DIR__ . '/sql/schema.sql';
    if (!is_file($schemaPath)) {
        json_error('Missing sql/schema.sql', 500);
    }
    $schemaSql = file_get_contents($schemaPath);
    // Strip comment-only lines and execute statements separated by semicolons
    $lines = preg_split('/\r\n|\r|\n/', $schemaSql);
    $cleanLines = [];
    foreach ($lines as $line) {
        $trim = ltrim($line);
        if (strpos($trim, '--') === 0 || $trim === '') {
            continue;
        }
        $cleanLines[] = $line;
    }
    $statements = explode(';', implode("\n", $cleanLines));
    $executed = 0;
    foreach ($statements as $stmtSql) {
        $s = trim($stmtSql);
        if ($s === '') {
            continue;
        }
        $pdo->exec($s);
        $executed++;
    }

    $seeded = false;
    $dotCount = (int)$pdo->query('SELECT COUNT(*) FROM dot_bao_caos')->fetchColumn();
    if ($dotCount === 0) {
        $seedPath = __DIR__ . '/sql/seed_data.json';
        if (!is_file($seedPath)) {
            json_error('Missing sql/seed_data.json', 500);
        }
        $seedData = json_decode(file_get_contents($seedPath), true);
        if (!is_array($seedData)) {
            json_error('Invalid sql/seed_data.json', 500);
        }
        seed_relational_data($pdo, $seedData, true);
        $seeded = true;
    }

    $usersCreated = 0;
    $userCount = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    if ($userCount === 0) {
        $insUser = $pdo->prepare(
            'INSERT INTO users (id, email, password_hash, role, giang_vien_id, full_name, must_change_password, is_active)
             VALUES (:id, :email, :hash, :role, :gv_id, :full_name, :mcp, 1)'
        );
        // Admin account
        $insUser->execute([
            ':id' => 'usr-admin-1',
            ':email' => 'admin@truong.edu.vn',
            ':hash' => password_hash('Admin@2026', PASSWORD_BCRYPT),
            ':role' => 'admin',
            ':gv_id' => null,
            ':full_name' => 'Admin hệ thống',
            ':mcp' => 1,
        ]);
        $usersCreated++;

        // Lecturer accounts
        $defaultGvHash = password_hash('Gv@2026', PASSWORD_BCRYPT);
        $gvs = $pdo->query('SELECT * FROM giang_viens ORDER BY ma_gv ASC')->fetchAll();
        foreach ($gvs as $gv) {
            $insUser->execute([
                ':id' => 'usr-' . $gv['id'],
                ':email' => strtolower($gv['email']),
                ':hash' => $defaultGvHash,
                ':role' => 'lecturer',
                ':gv_id' => $gv['id'],
                ':full_name' => format_gv_name($gv),
                ':mcp' => 1,
            ]);
            $usersCreated++;
        }
    }

    $tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
    $counts = [];
    foreach ($tables as $t) {
        $counts[$t] = (int)$pdo->query("SELECT COUNT(*) FROM `{$t}`")->fetchColumn();
    }

    json_response([
        'ok' => true,
        'php_version' => PHP_VERSION,
        'schema_statements' => $executed,
        'seeded_initial_data' => $seeded,
        'users_created' => $usersCreated,
        'table_count' => count($tables),
        'tables' => $counts,
        'warning' => 'DELETE api/install.php IMMEDIATELY after verifying!',
    ], 200);
} catch (Throwable $e) {
    json_error('Install failed: ' . $e->getMessage(), 500);
}
