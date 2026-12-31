<?php
if (!defined('TT_TN_API')) {
    http_response_code(403);
    exit;
}

// Copy this file to config.php on the hosting server and fill in real credentials.
// NEVER commit or package real config.php into the deployment ZIP.
return [
    'db_host' => 'localhost',
    'db_name' => 'CHANGE_ME_tttn',
    'db_user' => 'CHANGE_ME_tttn',
    'db_pass' => 'CHANGE_ME_PASSWORD',
    'install_token' => 'CHANGE_ME_RANDOM_HEX_TOKEN',
];
