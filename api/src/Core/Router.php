<?php

declare(strict_types=1);

namespace Zion\Core;

/**
 * Micro-routeur MVC natif PHP 8 supportant les routes statiques et dynamiques (/api/tracks/{id}).
 */
final class Router
{
    /**
     * @var array<int, array{
     *     method: string,
     *     pattern: string,
     *     regex: string,
     *     handler: array{0: class-string, 1: string}
     * }>
     */
    private array $routes = [];

    /**
     * @param array{0: class-string, 1: string} $handler
     */
    public function get(string $pattern, array $handler): self
    {
        return $this->add('GET', $pattern, $handler);
    }

    /**
     * @param array{0: class-string, 1: string} $handler
     */
    public function post(string $pattern, array $handler): self
    {
        return $this->add('POST', $pattern, $handler);
    }

    /**
     * @param array{0: class-string, 1: string} $handler
     */
    public function put(string $pattern, array $handler): self
    {
        return $this->add('PUT', $pattern, $handler);
    }

    /**
     * @param array{0: class-string, 1: string} $handler
     */
    public function delete(string $pattern, array $handler): self
    {
        return $this->add('DELETE', $pattern, $handler);
    }

    /**
     * @param array{0: class-string, 1: string} $handler
     */
    public function add(string $method, string $pattern, array $handler): self
    {
        $normalized = '/' . trim($pattern, '/');
        $regex = preg_replace('/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/', '(?P<$1>[^/]+)', $normalized);

        $this->routes[] = [
            'method' => strtoupper($method),
            'pattern' => $normalized,
            'regex' => '#^' . ($regex ?? $normalized) . '$#',
            'handler' => $handler,
        ];

        return $this;
    }

    public function dispatch(Request $request): void
    {
        $pathMatched = false;

        foreach ($this->routes as $route) {
            if (preg_match($route['regex'], $request->getPath(), $matches) !== 1) {
                continue;
            }

            $pathMatched = true;

            if ($route['method'] !== $request->getMethod()) {
                continue;
            }

            $params = [];
            foreach ($matches as $key => $value) {
                if (is_string($key)) {
                    $params[$key] = $value;
                }
            }
            $request->setParams($params);

            [$controllerClass, $action] = $route['handler'];
            $controller = new $controllerClass();
            $controller->$action($request);
            return;
        }

        if ($pathMatched) {
            throw HttpException::methodNotAllowed(
                sprintf('Méthode %s non autorisée pour %s.', $request->getMethod(), $request->getPath())
            );
        }

        throw HttpException::notFound(
            sprintf('Route API introuvable : %s %s', $request->getMethod(), $request->getPath())
        );
    }
}
