<?php

declare(strict_types=1);

namespace Zion\Core;

use RuntimeException;
use Throwable;

/**
 * Exception métier / HTTP permettant de renvoyer proprement
 * des codes de statut normalisés (400, 404, 405, 422, 500, 503).
 */
final class HttpException extends RuntimeException
{
    private int $statusCode;

    /** @var array<string, mixed>|null */
    private ?array $details;

    /**
     * @param array<string, mixed>|null $details
     */
    public function __construct(
        string $message,
        int $statusCode = 500,
        ?array $details = null,
        ?Throwable $previous = null
    ) {
        parent::__construct($message, $statusCode, $previous);
        $this->statusCode = $statusCode;
        $this->details = $details;
    }

    public function getStatusCode(): int
    {
        return $this->statusCode;
    }

    /**
     * @return array<string, mixed>|null
     */
    public function getDetails(): ?array
    {
        return $this->details;
    }

    /**
     * @param array<string, mixed>|null $details
     */
    public static function badRequest(string $message, ?array $details = null): self
    {
        return new self($message, 400, $details);
    }

    public static function notFound(string $message = 'Ressource introuvable.'): self
    {
        return new self($message, 404);
    }

    public static function methodNotAllowed(string $message = 'Méthode HTTP non autorisée.'): self
    {
        return new self($message, 405);
    }
}
