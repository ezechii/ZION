<?php

declare(strict_types=1);

use Zion\Controllers\HealthController;
use Zion\Controllers\RatingController;
use Zion\Controllers\ResolveController;
use Zion\Controllers\TrackController;
use Zion\Core\HttpException;
use Zion\Core\JsonResponse;
use Zion\Core\Request;
use Zion\Core\Router;

// Autoloader PSR-4 (Composer si installé, sinon autoloader natif léger pour le namespace Zion\)
$composerAutoload = dirname(__DIR__) . '/vendor/autoload.php';
if (is_file($composerAutoload)) {
    require_once $composerAutoload;
} else {
    spl_autoload_register(static function (string $class): void {
        $prefix = 'Zion\\';
        if (!str_starts_with($class, $prefix)) {
            return;
        }

        $relativeClass = substr($class, strlen($prefix));
        $file = dirname(__DIR__) . '/src/' . str_replace('\\', '/', $relativeClass) . '.php';
        if (is_file($file)) {
            require_once $file;
        }
    });
}

// En-têtes CORS propres pour le frontend React/Vite & PWA
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-YouTube-Api-Key');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

try {
    $router = new Router();

    // Routes système
    $router->get('/api', [HealthController::class, 'index']);
    $router->get('/api/health', [HealthController::class, 'index']);

    // Routes métiers ZION-5 & V2 ZION-11 (routes statiques avant /api/tracks/{id})
    $router->get('/api/tracks', [TrackController::class, 'index']);
    $router->post('/api/tracks', [TrackController::class, 'store']);
    $router->post('/api/tracks/upsert-external', [TrackController::class, 'upsertExternal']);
    $router->get('/api/tracks/search', [TrackController::class, 'search']);
    $router->get('/api/tracks/automix', [TrackController::class, 'autoMix']);
    $router->get('/api/tracks/{id}', [TrackController::class, 'show']);

    $router->get('/api/resolve/youtube', [ResolveController::class, 'youtube']);
    $router->post('/api/ratings', [RatingController::class, 'store']);

    // Référentiels pour le frontend
    $router->get('/api/genres', [TrackController::class, 'genres']);
    $router->get('/api/moods', [TrackController::class, 'moods']);

    $request = Request::fromGlobals();
    $router->dispatch($request);
} catch (HttpException $e) {
    JsonResponse::error($e->getMessage(), $e->getStatusCode(), $e->getDetails());
} catch (Throwable $e) {
    $isDev = (getenv('APP_ENV') ?: 'development') === 'development';
    JsonResponse::error(
        'Erreur interne du serveur.',
        500,
        $isDev ? ['exception' => $e->getMessage()] : null
    );
}
