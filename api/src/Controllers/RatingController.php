<?php

declare(strict_types=1);

namespace Zion\Controllers;

use Zion\Core\HttpException;
use Zion\Core\JsonResponse;
use Zion\Core\Request;
use Zion\Models\RatingModel;
use Zion\Models\TrackModel;

/**
 * Contrôleur des notations /10 (POST /api/ratings).
 */
final class RatingController
{
    public function store(Request $request): void
    {
        $body = $request->getBody();

        $trackId = isset($body['track_id']) && is_numeric($body['track_id'])
            ? (int) $body['track_id']
            : 0;

        if ($trackId <= 0) {
            throw HttpException::badRequest('Le champ track_id est requis et doit être un entier positif.');
        }

        if (!isset($body['score_sur_10']) || !is_numeric($body['score_sur_10'])) {
            throw HttpException::badRequest('Le champ score_sur_10 est requis et doit être numérique.');
        }

        $score = self::validateScore((float) $body['score_sur_10']);

        $trackModel = new TrackModel();
        if (!$trackModel->exists($trackId)) {
            throw HttpException::notFound(sprintf('Morceau introuvable (id=%d).', $trackId));
        }

        $journal = isset($body['journal_reflexion']) && is_string($body['journal_reflexion'])
            ? trim($body['journal_reflexion'])
            : null;
        if ($journal === '') {
            $journal = null;
        }

        $dateEcoute = isset($body['date_ecoute']) && is_string($body['date_ecoute'])
            ? trim($body['date_ecoute'])
            : null;
        if ($dateEcoute === '') {
            $dateEcoute = null;
        }

        $ratingModel = new RatingModel();
        $created = $ratingModel->create([
            'track_id' => $trackId,
            'score_sur_10' => $score,
            'coup_de_coeur' => (bool) ($body['coup_de_coeur'] ?? false),
            'journal_reflexion' => $journal,
            'date_ecoute' => $dateEcoute,
        ]);

        JsonResponse::success($created, 201);
    }

    public static function validateScore(float $score): float
    {
        if ($score < 0.0 || $score > 10.0) {
            throw HttpException::badRequest('La note score_sur_10 doit être comprise entre 0.0 et 10.0.');
        }

        $scaled = (int) round($score * 10);
        if (abs(($score * 10) - $scaled) > 0.001 || ($scaled % 5) !== 0) {
            throw HttpException::badRequest(
                'La note score_sur_10 doit respecter un pas de 0.5 point (ex: 8.5, 9.0, 9.5).'
            );
        }

        return $scaled / 10.0;
    }
}
