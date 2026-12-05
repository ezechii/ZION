<?php

declare(strict_types=1);

namespace Zion\Models;

/**
 * Gestion des notations /10 (par demi-points) et du journal d'écoute.
 */
final class RatingModel extends BaseModel
{
    /**
     * @return array<int, array<string, mixed>>
     */
    public function findByTrackId(int $trackId): array
    {
        $sql = 'SELECT id, track_id, score_sur_10, coup_de_coeur, journal_reflexion, date_ecoute '
            . 'FROM ratings WHERE track_id = :track_id ORDER BY date_ecoute DESC, id DESC';

        return $this->fetchAll($sql, ['track_id' => $trackId]);
    }

    /**
     * @param array{
     *     track_id: int,
     *     score_sur_10: float,
     *     coup_de_coeur: bool,
     *     journal_reflexion: ?string,
     *     date_ecoute: ?string
     * } $data
     * @return array<string, mixed>
     */
    public function create(array $data): array
    {
        $sql = 'INSERT INTO ratings (track_id, score_sur_10, coup_de_coeur, journal_reflexion, date_ecoute) '
            . 'VALUES (:track_id, :score_sur_10, :coup_de_coeur, :journal_reflexion, COALESCE(:date_ecoute, NOW()))';

        $stmt = $this->db->prepare($sql);
        $stmt->execute([
            'track_id' => $data['track_id'],
            'score_sur_10' => number_format($data['score_sur_10'], 1, '.', ''),
            'coup_de_coeur' => $data['coup_de_coeur'] ? 1 : 0,
            'journal_reflexion' => $data['journal_reflexion'],
            'date_ecoute' => $data['date_ecoute'],
        ]);

        $id = (int) $this->db->lastInsertId();
        $created = $this->fetchOne(
            'SELECT id, track_id, score_sur_10, coup_de_coeur, journal_reflexion, date_ecoute '
            . 'FROM ratings WHERE id = :id',
            ['id' => $id]
        );

        return $created ?? ['id' => $id];
    }
}
