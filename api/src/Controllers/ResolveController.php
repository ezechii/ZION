<?php

declare(strict_types=1);

namespace Zion\Controllers;

use Zion\Core\HttpException;
use Zion\Core\JsonResponse;
use Zion\Core\Request;
use Zion\Models\TrackModel;

/**
 * Résolveur YouTube V2 (ZION-11) : associe un titre du catalogue mondial Deezer
 * à son flux intégral intégrable YouTube (Audio Officiel / Topic) avec cache MySQL.
 */
final class ResolveController
{
    public function youtube(Request $request): void
    {
        $artistRaw = $request->query('artist', '');
        $titleRaw = $request->query('title', '');
        $artist = is_string($artistRaw) ? trim($artistRaw) : '';
        $title = is_string($titleRaw) ? trim($titleRaw) : '';

        if ($artist === '' || $title === '') {
            throw HttpException::badRequest('Les paramètres artist et title sont obligatoires.');
        }

        $trackIdRaw = $request->query('track_id');
        $trackId = is_numeric($trackIdRaw) && (int) $trackIdRaw > 0 ? (int) $trackIdRaw : null;

        $deezerIdRaw = $request->query('deezer_id');
        $deezerId = is_numeric($deezerIdRaw) && (int) $deezerIdRaw > 0 ? (int) $deezerIdRaw : null;

        $fresh = $request->query('fresh') === '1' || $request->query('fresh') === 'true';

        $cacheKey = $deezerId !== null
            ? 'dz:' . $deezerId
            : 'h:' . hash(
                'sha256',
                strtolower(self::normalizeAscii($artist) . '::' . self::normalizeAscii($title))
            );

        $trackModel = null;
        try {
            $trackModel = new TrackModel();
            if (!$fresh) {
                $cached = $trackModel->findCachedYouTubeResolution($trackId, $deezerId, $cacheKey);
                if ($cached !== null) {
                    JsonResponse::success([
                        'video_id' => $cached['video_id'],
                        'candidates' => $cached['candidates'],
                        'resolved_via' => $cached['resolved_via'],
                        'cached' => true,
                    ]);
                    return;
                }
            }
        } catch (\Throwable) {
            // Poursuit la résolution en direct même si MySQL est momentanément indisponible
        }

        $apiKeyHeader = isset($_SERVER['HTTP_X_YOUTUBE_API_KEY']) && is_string($_SERVER['HTTP_X_YOUTUBE_API_KEY'])
            ? trim($_SERVER['HTTP_X_YOUTUBE_API_KEY'])
            : '';
        $apiKeyEnv = getenv('YOUTUBE_API_KEY');
        $apiKey = $apiKeyHeader !== ''
            ? $apiKeyHeader
            : (is_string($apiKeyEnv) ? trim($apiKeyEnv) : '');

        $resolved = null;
        if ($apiKey !== '') {
            $resolved = $this->resolveViaYouTubeDataApi($artist, $title, $apiKey);
        }

        if ($resolved === null) {
            $resolved = $this->resolveViaPublicYouTubeSearch($artist, $title);
        }

        if ($resolved === null) {
            throw HttpException::notFound('Aucun flux YouTube intégrable trouvé pour ce morceau.');
        }

        $cacheableSources = ['youtube_embed_verified', 'youtube_data_api_v3'];
        if ($trackModel !== null && in_array($resolved['resolved_via'], $cacheableSources, true)) {
            $trackModel->saveCachedYouTubeResolution(
                $trackId,
                $deezerId,
                $cacheKey,
                $resolved['video_id'],
                $resolved['candidates'],
                $resolved['resolved_via']
            );
        }

        JsonResponse::success([
            'video_id' => $resolved['video_id'],
            'candidates' => $resolved['candidates'],
            'resolved_via' => $resolved['resolved_via'],
            'cached' => false,
        ]);
    }

    /**
     * @return array{video_id: string, candidates: array<int, string>, resolved_via: string}|null
     */
    private function resolveViaYouTubeDataApi(string $artist, string $title, string $apiKey): ?array
    {
        $query = urlencode($artist . ' ' . $title . ' official audio');
        $url = 'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video'
            . '&videoEmbeddable=true&maxResults=4&q=' . $query . '&key=' . urlencode($apiKey);

        $raw = $this->httpGet($url);
        if ($raw === null) {
            return null;
        }

        $payload = json_decode($raw, true);
        if (!is_array($payload) || empty($payload['items']) || !is_array($payload['items'])) {
            return null;
        }

        $candidates = [];
        foreach ($payload['items'] as $item) {
            if (is_array($item) && isset($item['id']['videoId']) && is_string($item['id']['videoId'])) {
                $candidates[] = $item['id']['videoId'];
            }
        }

        if ($candidates === []) {
            return null;
        }

        return [
            'video_id' => $candidates[0],
            'candidates' => $candidates,
            'resolved_via' => 'youtube_data_api_v3',
        ];
    }

    /**
     * Recherche publique 2 passes avec vérification réelle de l'intégrabilité /embed/.
     *
     * @return array{video_id: string, candidates: array<int, string>, resolved_via: string}|null
     */
    private function resolveViaPublicYouTubeSearch(string $artist, string $title): ?array
    {
        $normTitle = self::normalizeAscii($title);
        $normArtist = self::normalizeAscii($artist);
        $titleTokens = self::meaningfulTokens($normTitle);
        $artistTokens = self::meaningfulTokens($normArtist);

        $seenIds = [];
        $fallbackIds = [];
        $scored = [];

        $queries = [
            $artist . ' ' . $title . ' official audio',
            $artist . ' ' . $title . ' lyrics audio',
        ];
        $deadline = microtime(true) + 8.0;

        foreach ($queries as $searchTerm) {
            if (microtime(true) >= $deadline || $scored !== []) {
                break;
            }
            $batchIds = $this->fetchYouTubeSearchIds($searchTerm);
            foreach ($batchIds as $vid) {
                if (microtime(true) >= $deadline || count($scored) >= 3) {
                    break;
                }
                if (isset($seenIds[$vid])) {
                    continue;
                }
                $seenIds[$vid] = true;
                $fallbackIds[] = $vid;

                $meta = $this->fetchOembedMeta($vid);
                if ($meta === null) {
                    continue;
                }
                if (!$this->isEmbedPlayable($vid)) {
                    continue;
                }

                $mTitle = self::normalizeAscii((string) ($meta['title'] ?? ''));
                $mAuthor = self::normalizeAscii((string) ($meta['author_name'] ?? ''));
                $score = self::scoreCandidate($mTitle, $mAuthor, $normTitle, $normArtist, $titleTokens, $artistTokens);
                $scored[] = ['id' => $vid, 'score' => $score];
            }
        }

        if ($scored !== []) {
            usort(
                $scored,
                static fn (array $a, array $b): int => $b['score'] <=> $a['score']
            );
            $ordered = array_map(static fn (array $item): string => $item['id'], $scored);

            return [
                'video_id' => $ordered[0],
                'candidates' => $ordered,
                'resolved_via' => 'youtube_embed_verified',
            ];
        }

        if ($fallbackIds === []) {
            return null;
        }

        return [
            'video_id' => $fallbackIds[0],
            'candidates' => array_slice($fallbackIds, 0, 8),
            'resolved_via' => 'youtube_search_fallback',
        ];
    }

    /**
     * @return array<int, string>
     */
    private function fetchYouTubeSearchIds(string $searchTerm): array
    {
        $query = urlencode($searchTerm);
        $searchUrl = 'https://www.youtube.com/results?search_query=' . $query . '&sp=EgIQAQ%253D%253D';
        $html = $this->httpGet($searchUrl, [
            'Accept-Language: fr-FR,fr;q=0.9,en;q=0.8',
            'Cookie: CONSENT=YES+cb.20210328-17-p0.en+FX+999',
        ]);

        if ($html === null) {
            return [];
        }

        $matches = [];
        preg_match_all('/"videoId":"([a-zA-Z0-9_-]{11})"/', $html, $matches);
        $rawIds = array_values(array_unique($matches[1]));

        return array_slice($rawIds, 0, 8);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function fetchOembedMeta(string $videoId): ?array
    {
        $oembedUrl = 'https://www.youtube.com/oembed?url='
            . urlencode('https://www.youtube.com/watch?v=' . $videoId)
            . '&format=json';
        $oeRaw = $this->httpGet($oembedUrl, [], 2.5);
        if ($oeRaw === null) {
            return null;
        }

        $meta = json_decode($oeRaw, true);

        return is_array($meta) ? $meta : null;
    }

    private function isEmbedPlayable(string $videoId): bool
    {
        $html = $this->httpGet(
            'https://www.youtube.com/embed/' . rawurlencode($videoId),
            [
                'Referer: http://localhost/',
                'Accept-Language: fr-FR,fr;q=0.9,en;q=0.8',
                'Cookie: CONSENT=YES+cb.20210328-17-p0.en+FX+999',
            ],
            2.5
        );

        if ($html === null) {
            return false;
        }

        if (!preg_match('/"embedded_player_response":"((?:\\\\.|[^"])*)"/', $html, $m)) {
            return true;
        }

        $unescaped = json_decode('"' . $m[1] . '"');
        if (!is_string($unescaped)) {
            return false;
        }

        $payload = json_decode($unescaped, true);
        if (!is_array($payload)) {
            return false;
        }

        $status = $payload['previewPlayabilityStatus']['status'] ?? null;

        return $status === 'OK';
    }

    /**
     * @param array<int, string> $extraHeaders
     */
    private function httpGet(string $url, array $extraHeaders = [], float $timeout = 4.0): ?string
    {
        $headers = array_merge([
            'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',
            'Accept: application/json, text/html;q=0.9, */*;q=0.8',
        ], $extraHeaders);

        $ctx = stream_context_create([
            'http' => [
                'method' => 'GET',
                'header' => implode("\r\n", $headers),
                'timeout' => $timeout,
                'ignore_errors' => false,
            ],
            'ssl' => [
                'verify_peer' => true,
                'verify_peer_name' => true,
            ],
        ]);

        $content = @file_get_contents($url, false, $ctx);

        return is_string($content) && $content !== '' ? $content : null;
    }

    /**
     * @return array<int, string>
     */
    private static function meaningfulTokens(string $normalized): array
    {
        if ($normalized === '') {
            return [];
        }
        $parts = explode(' ', $normalized);
        $tokens = [];
        foreach ($parts as $p) {
            if ($p !== '' && (strlen($p) >= 2 || ctype_digit($p))) {
                $tokens[] = $p;
            }
        }

        return $tokens;
    }

    /**
     * @param array<int, string> $titleTokens
     * @param array<int, string> $artistTokens
     */
    private static function scoreCandidate(
        string $mTitle,
        string $mAuthor,
        string $normTitle,
        string $normArtist,
        array $titleTokens,
        array $artistTokens
    ): int {
        $score = 0;
        $titleMatched = false;

        if ($normTitle !== '' && str_contains($mTitle, $normTitle)) {
            $score += 45;
            $titleMatched = true;
            if ($mTitle === $normTitle) {
                $score += 10;
            }
        } elseif ($titleTokens !== []) {
            $hits = 0;
            foreach ($titleTokens as $tok) {
                if (str_contains($mTitle, $tok)) {
                    $hits++;
                }
            }
            if ($hits === count($titleTokens)) {
                $score += 38;
                $titleMatched = true;
            } elseif ($hits > 0 && ($hits / count($titleTokens)) >= 0.6) {
                $score += 18;
                $titleMatched = true;
            } else {
                $score -= 30;
            }
        }

        $combined = $mAuthor . ' ' . $mTitle;
        if ($normArtist !== '' && str_contains($combined, $normArtist)) {
            $score += 22;
        } elseif ($artistTokens !== []) {
            $aHits = 0;
            foreach ($artistTokens as $tok) {
                if (str_contains($combined, $tok)) {
                    $aHits++;
                }
            }
            if ($aHits > 0) {
                $score += (int) round(18 * ($aHits / count($artistTokens)));
            }
        }

        if ($titleMatched && str_contains($mAuthor, 'topic')) {
            $score += 14;
        }
        if ($titleMatched && str_contains($mTitle, 'audio')) {
            $score += 8;
        }
        if (str_contains($mTitle, 'live') && !str_contains($normTitle, 'live')) {
            $score -= 10;
        }
        $unwantedTags = [
            'cover', 'slowed', 'drumless', 'instrumental', 'karaoke', 'remix', 'sped up', 'nightcore', '8d',
        ];
        foreach ($unwantedTags as $tag) {
            if (str_contains($mTitle, $tag) && !str_contains($normTitle, $tag)) {
                $score -= 14;
            }
        }

        return $score;
    }

    private static function normalizeAscii(string $input): string
    {
        $lower = mb_strtolower($input, 'UTF-8');
        $translit = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $lower);
        $clean = is_string($translit) ? $translit : $lower;
        $alnum = preg_replace('/[^a-z0-9\s]/', ' ', $clean);
        $collapsed = preg_replace('/\s+/', ' ', (string) $alnum);

        return trim((string) $collapsed);
    }
}
