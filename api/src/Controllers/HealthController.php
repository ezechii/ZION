<?php

declare(strict_types=1);

namespace Zion\Controllers;

use Zion\Config\Database;
use Zion\Core\JsonResponse;
use Zion\Core\Request;

/**
 * Contrôleur de diagnostic de l'API REST ZION (GET /api/health).
 */
final class HealthController
{
    public function index(Request $request): void
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->query('SELECT COUNT(*) AS total FROM tracks');
        $row = $stmt !== false ? $stmt->fetch() : false;
        $tracksCount = is_array($row) ? (int) ($row['total'] ?? 0) : 0;

        JsonResponse::success([
            'service' => 'zion-api',
            'architecture' => 'PHP 8 MVC / POO',
            'php_version' => PHP_VERSION,
            'database' => 'connected',
            'tracks_count' => $tracksCount,
        ]);
    }
}
