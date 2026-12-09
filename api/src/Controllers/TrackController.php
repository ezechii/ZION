<?php

declare(strict_types=1);

namespace Zion\Controllers;

use Zion\Core\HttpException;
use Zion\Core\JsonResponse;
use Zion\Core\Request;
use Zion\Models\RatingModel;
use Zion\Models\ReferenceModel;
use Zion\Models\TrackModel;

/**
 * Contrôleur des morceaux, recherche multicritère, Auto-Mix et référentiels (ZION-5).
 */
final class TrackController
{
    private const ALLOWED_SOURCES = ['deezer', 'youtube', 'radio_flac', 'local'];

    public function index(Request $request): void
    {
        $page = max(1, (int) $request->query('page', 1));
        $limit = min(50, max(1, (int) $request->query('limit', 10)));

        $model = new TrackModel();
        $result = $model->paginate($page, $limit);
        $totalPages = (int) ceil($result['total'] / $limit);

        JsonResponse::success($result['items'], 200, [
            'page' => $page,
            'limit' => $limit,
            'total' => $result['total'],
            'total_pages' => max(1, $totalPages),
        ]);
    }

    public function show(Request $request): void
    {
        $idRaw = $request->param('id');
        if ($idRaw === null || !ctype_digit($idRaw)) {
            throw HttpException::badRequest('Identifiant de morceau invalide.');
        }

        $id = (int) $idRaw;
        $trackModel = new TrackModel();
        $track = $trackModel->findById($id);

        if ($track === null) {
            throw HttpException::notFound(sprintf('Morceau introuvable (id=%d).', $id));
        }

        $ratingModel = new RatingModel();
        $track['ratings'] = $ratingModel->findByTrackId($id);

        JsonResponse::success($track);
    }

    public function store(Request $request): void
    {
        $body = $request->getBody();

        $titre = isset($body['titre']) && is_string($body['titre']) ? trim($body['titre']) : '';
        $artiste = isset($body['artiste']) && is_string($body['artiste']) ? trim($body['artiste']) : '';
        $duree = isset($body['duree_secondes']) && is_numeric($body['duree_secondes'])
            ? (int) $body['duree_secondes']
            : 0;

        if ($titre === '' || $artiste === '' || $duree <= 0) {
            throw HttpException::badRequest(
                'Les champs titre, artiste et duree_secondes (> 0) sont obligatoires.'
            );
        }

        $sourceType = isset($body['source_type']) && is_string($body['source_type'])
            ? strtolower(trim($body['source_type']))
            : 'deezer';

        if (!in_array($sourceType, self::ALLOWED_SOURCES, true)) {
            throw HttpException::badRequest(
                'Le champ source_type doit être parmi : ' . implode(', ', self::ALLOWED_SOURCES) . '.'
            );
        }

        $initialRating = null;
        if (isset($body['score_sur_10'])) {
            if (!is_numeric($body['score_sur_10'])) {
                throw HttpException::badRequest('Le champ score_sur_10 doit être numérique.');
            }
            $initialRating = [
                'score_sur_10' => RatingController::validateScore((float) $body['score_sur_10']),
                'coup_de_coeur' => (bool) ($body['coup_de_coeur'] ?? false),
                'journal_reflexion' => isset($body['journal_reflexion']) && is_string($body['journal_reflexion'])
                    ? trim($body['journal_reflexion'])
                    : null,
            ];
        }

        $moodIds = [];
        if (isset($body['mood_ids']) && is_array($body['mood_ids'])) {
            foreach ($body['mood_ids'] as $mid) {
                if (is_numeric($mid) && (int) $mid > 0) {
                    $moodIds[] = (int) $mid;
                }
            }
        }

        $trackData = [
            'titre' => $titre,
            'artiste' => $artiste,
            'album' => isset($body['album']) && is_string($body['album']) ? trim($body['album']) : null,
            'annee' => isset($body['annee']) && is_numeric($body['annee']) ? (int) $body['annee'] : null,
            'url_pochette' => isset($body['url_pochette']) && is_string($body['url_pochette'])
                ? trim($body['url_pochette'])
                : null,
            'duree_secondes' => $duree,
            'genre_id' => isset($body['genre_id']) && is_numeric($body['genre_id']) ? (int) $body['genre_id'] : null,
            'couleur_dominante' => isset($body['couleur_dominante']) && is_string($body['couleur_dominante'])
                ? trim($body['couleur_dominante'])
                : null,
            'bpm' => isset($body['bpm']) && is_numeric($body['bpm']) ? (int) $body['bpm'] : null,
            'tonalite_camelot' => isset($body['tonalite_camelot']) && is_string($body['tonalite_camelot'])
                ? strtoupper(trim($body['tonalite_camelot']))
                : null,
            'source_type' => $sourceType,
            'source_url' => isset($body['source_url']) && is_string($body['source_url'])
                ? trim($body['source_url'])
                : null,
        ];

        $model = new TrackModel();
        $created = $model->createWithOptionalRating($trackData, $moodIds, $initialRating);

        JsonResponse::success($created, 201);
    }

    public function upsertExternal(Request $request): void
    {
        $body = $request->getBody();

        $titre = isset($body['titre']) && is_string($body['titre']) ? trim($body['titre']) : '';
        $artiste = isset($body['artiste']) && is_string($body['artiste']) ? trim($body['artiste']) : '';

        if ($titre === '' || $artiste === '') {
            throw HttpException::badRequest('Les champs titre et artiste sont obligatoires.');
        }

        $ratingData = null;
        if (isset($body['score_sur_10'])) {
            if (!is_numeric($body['score_sur_10'])) {
                throw HttpException::badRequest('Le champ score_sur_10 doit être numérique.');
            }
            $ratingData = [
                'score_sur_10' => RatingController::validateScore((float) $body['score_sur_10']),
                'coup_de_coeur' => (bool) ($body['coup_de_coeur'] ?? false),
                'journal_reflexion' => isset($body['journal_reflexion']) && is_string($body['journal_reflexion'])
                    ? trim($body['journal_reflexion'])
                    : null,
            ];
        }

        $moodNames = [];
        if (isset($body['moods']) && is_array($body['moods'])) {
            foreach ($body['moods'] as $m) {
                if (is_string($m) && trim($m) !== '') {
                    $moodNames[] = trim($m);
                }
            }
        }

        $trackData = [
            'titre' => $titre,
            'artiste' => $artiste,
            'album' => isset($body['album']) && is_string($body['album']) ? trim($body['album']) : null,
            'annee' => isset($body['annee']) && is_numeric($body['annee']) ? (int) $body['annee'] : null,
            'url_pochette' => isset($body['url_pochette']) && is_string($body['url_pochette'])
                ? trim($body['url_pochette'])
                : null,
            'duree_secondes' => isset($body['duree_secondes']) && is_numeric($body['duree_secondes'])
                ? max(30, (int) $body['duree_secondes'])
                : 210,
            'genre_nom' => isset($body['genre_nom']) && is_string($body['genre_nom'])
                ? trim($body['genre_nom'])
                : null,
            'couleur_dominante' => isset($body['couleur_dominante']) && is_string($body['couleur_dominante'])
                ? trim($body['couleur_dominante'])
                : '#6A4E3B',
            'bpm' => isset($body['bpm']) && is_numeric($body['bpm']) ? (int) $body['bpm'] : null,
            'source_url' => isset($body['source_url']) && is_string($body['source_url'])
                ? trim($body['source_url'])
                : null,
            'deezer_id' => isset($body['deezer_id']) && is_numeric($body['deezer_id'])
                ? (int) $body['deezer_id']
                : null,
            'youtube_video_id' => isset($body['youtube_video_id']) && is_string($body['youtube_video_id'])
                ? trim($body['youtube_video_id'])
                : null,
        ];

        $model = new TrackModel();
        $saved = $model->upsertExternalTrack($trackData, $moodNames, $ratingData);

        JsonResponse::success($saved, 201);
    }

    public function search(Request $request): void
    {
        $genre = $request->query('genre');
        $mood = $request->query('mood');
        $q = $request->query('q');
        $minScore = $request->query('min_score');

        $filters = [
            'genre' => is_string($genre) && trim($genre) !== '' ? trim($genre) : null,
            'mood' => is_string($mood) && trim($mood) !== '' ? trim($mood) : null,
            'q' => is_string($q) && trim($q) !== '' ? trim($q) : null,
            'min_score' => is_numeric($minScore) ? (float) $minScore : null,
        ];

        $model = new TrackModel();
        $items = $model->search($filters);

        JsonResponse::success($items, 200, [
            'count' => count($items),
            'filters' => array_filter($filters, static fn (mixed $v): bool => $v !== null),
        ]);
    }

    public function autoMix(Request $request): void
    {
        $limit = min(30, max(1, (int) $request->query('limit', 10)));
        $model = new TrackModel();
        $queue = $model->getAutoMixQueue($limit);

        JsonResponse::success($queue, 200, [
            'strategy' => 'harmonic_bpm_camelot',
            'count' => count($queue),
        ]);
    }

    public function genres(Request $request): void
    {
        $model = new ReferenceModel();
        JsonResponse::success($model->getAllGenres());
    }

    public function moods(Request $request): void
    {
        $model = new ReferenceModel();
        JsonResponse::success($model->getAllMoods());
    }
}
