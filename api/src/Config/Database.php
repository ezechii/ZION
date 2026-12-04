<?php

declare(strict_types=1);

namespace Zion\Config;

use PDO;
use PDOException;
use Zion\Core\HttpException;

/**
 * Gestionnaire Singleton de connexion PDO vers MySQL 8.
 * Garantit l'utilisation de vraies requêtes préparées (EMULATE_PREPARES = false).
 */
final class Database
{
    private static ?PDO $instance = null;

    private function __construct()
    {
    }

    private function __clone()
    {
    }

    public static function getConnection(): PDO
    {
        if (self::$instance instanceof PDO) {
            return self::$instance;
        }

        $host = getenv('DB_HOST') ?: 'db';
        $port = getenv('DB_PORT') ?: '3306';
        $dbName = getenv('DB_NAME') ?: 'zion_db';
        $user = getenv('DB_USER') ?: 'zion_user';
        $pass = getenv('DB_PASS') ?: 'zion_secret';

        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
            $host,
            $port,
            $dbName
        );

        try {
            self::$instance = new PDO($dsn, $user, $pass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_TIMEOUT => 5,
            ]);
        } catch (PDOException $e) {
            $isDev = (getenv('APP_ENV') ?: 'development') === 'development';
            throw new HttpException(
                'Impossible de se connecter à la base de données MySQL.',
                503,
                $isDev ? ['pdo_error' => $e->getMessage()] : null,
                $e
            );
        }

        return self::$instance;
    }

    public static function reset(): void
    {
        self::$instance = null;
    }
}
