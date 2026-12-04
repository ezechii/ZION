<?php

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);

if ($uri === '/api/health' || $uri === '/api' || $uri === '/api/') {
    $dbStatus = 'disconnected';
    $dbError = null;

    try {
        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
            getenv('DB_HOST') ?: 'db',
            getenv('DB_PORT') ?: '3306',
            getenv('DB_NAME') ?: 'zion_db'
        );
        $pdo = new PDO(
            $dsn,
            getenv('DB_USER') ?: 'zion_user',
            getenv('DB_PASS') ?: 'zion_secret',
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 3]
        );
        $pdo->query('SELECT 1');
        $dbStatus = 'connected';
    } catch (Throwable $e) {
        $dbError = $e->getMessage();
    }

    http_response_code($dbStatus === 'connected' ? 200 : 503);
    echo json_encode([
        'status' => $dbStatus === 'connected' ? 'success' : 'error',
        'data' => [
            'service' => 'zion-api',
            'php_version' => PHP_VERSION,
            'database' => $dbStatus,
            'error' => $dbError,
        ],
    ], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit;
}

http_response_code(404);
echo json_encode([
    'status' => 'error',
    'message' => 'Route API introuvable (le routeur MVC complet arrive dans ZION-4).',
], JSON_UNESCAPED_UNICODE);
