<?php

declare(strict_types=1);

namespace Zion\Core;

/**
 * Représentation propre d'une requête HTTP entrante (méthode, chemin, query, corps JSON, paramètres de route).
 */
final class Request
{
    private string $method;
    private string $path;

    /** @var array<string, mixed> */
    private array $query;

    /** @var array<string, mixed> */
    private array $body;

    /** @var array<string, string> */
    private array $params = [];

    /**
     * @param array<string, mixed> $query
     * @param array<string, mixed> $body
     */
    public function __construct(string $method, string $path, array $query = [], array $body = [])
    {
        $this->method = strtoupper($method);
        $normalized = '/' . trim($path, '/');
        $this->path = $normalized === '/' ? '/' : $normalized;
        $this->query = $query;
        $this->body = $body;
    }

    public static function fromGlobals(): self
    {
        $method = (string) ($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $rawUri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
        $path = (string) (parse_url($rawUri, PHP_URL_PATH) ?: '/');

        $body = [];
        $rawInput = file_get_contents('php://input');

        if (is_string($rawInput) && trim($rawInput) !== '') {
            $decoded = json_decode($rawInput, true);
            if (json_last_error() !== JSON_ERROR_NONE || !is_array($decoded)) {
                throw HttpException::badRequest('Le corps de la requête doit être un objet JSON valide.');
            }
            $body = $decoded;
        }

        return new self($method, $path, $_GET, $body);
    }

    public function getMethod(): string
    {
        return $this->method;
    }

    public function getPath(): string
    {
        return $this->path;
    }

    public function query(string $key, mixed $default = null): mixed
    {
        return $this->query[$key] ?? $default;
    }

    /**
     * @return array<string, mixed>
     */
    public function getBody(): array
    {
        return $this->body;
    }

    /**
     * @param array<string, string> $params
     */
    public function setParams(array $params): void
    {
        $this->params = $params;
    }

    public function param(string $key, ?string $default = null): ?string
    {
        return $this->params[$key] ?? $default;
    }
}
