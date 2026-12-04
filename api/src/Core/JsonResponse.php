<?php

declare(strict_types=1);

namespace Zion\Core;

/**
 * Formateur unique des réponses JSON de l'API ZION :
 * - Succès : { "status": "success", "data": ... }
 * - Erreur : { "status": "error", "message": ... }
 */
final class JsonResponse
{
    /**
     * @param mixed $data
     * @param array<string, mixed>|null $meta
     */
    public static function success(mixed $data, int $statusCode = 200, ?array $meta = null): void
    {
        $payload = [
            'status' => 'success',
            'data' => $data,
        ];

        if ($meta !== null) {
            $payload['meta'] = $meta;
        }

        self::send($payload, $statusCode);
    }

    /**
     * @param array<string, mixed>|null $details
     */
    public static function error(string $message, int $statusCode = 400, ?array $details = null): void
    {
        $payload = [
            'status' => 'error',
            'message' => $message,
        ];

        if ($details !== null) {
            $payload['details'] = $details;
        }

        self::send($payload, $statusCode);
    }

    /**
     * @param array<string, mixed> $payload
     */
    private static function send(array $payload, int $statusCode): void
    {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');

        $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        echo $json !== false ? $json : '{"status":"error","message":"Erreur de sérialisation JSON."}';
    }
}
