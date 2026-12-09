<?php

declare(strict_types=1);

namespace Zion\Models;

use PDO;
use Throwable;

/**
 * Modèle principal des morceaux ZION (pagination, création transactionnelle,
 * recherche multicritère indexée et ordonnancement Auto-Mix).
 */
final class TrackModel extends BaseModel
{
    /**
     * @return array{items: array<int, array<string, mixed>>, total: int}
     */
    public function paginate(int $page, int $limit): array
    {
        $offset = ($page - 1) * $limit;

        $countRow = $this->fetchOne('SELECT COUNT(*) AS total FROM tracks');
        $total = $countRow !== null ? (int) ($countRow['total'] ?? 0) : 0;

        $sql = 'SELECT * FROM v_tracks_summary ORDER BY derniere_ecoute DESC, id DESC LIMIT :limit OFFSET :offset';
        $stmt = $this->db->prepare($sql);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $rows = $stmt->fetchAll();

        return [
            'items' => array_map([$this, 'formatTrack'], $rows),
            'total' => $total,
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    public function findById(int $id): ?array
    {
        $row = $this->fetchOne('SELECT * FROM v_tracks_summary WHERE id = :id', ['id' => $id]);

        return $row !== null ? $this->formatTrack($row) : null;
    }

    public function exists(int $id): bool
    {
        $row = $this->fetchOne('SELECT id FROM tracks WHERE id = :id', ['id' => $id]);

        return $row !== null;
    }

    /**
     * Recherche multicritère optimisée par les index SQL (genre, mood, texte, note minimale).
     *
     * @param array{genre?: ?string, mood?: ?string, q?: ?string, min_score?: ?float} $filters
     * @return array<int, array<string, mixed>>
     */
    public function search(array $filters): array
    {
        $where = [];
        $params = [];

        if (!empty($filters['genre'])) {
            $where[] = '(g.slug = :genre_slug OR g.nom = :genre_nom)';
            $params['genre_slug'] = strtolower($filters['genre']);
            $params['genre_nom'] = $filters['genre'];
        }

        if (!empty($filters['mood'])) {
            $where[] = 'EXISTS (SELECT 1 FROM track_moods tm2 '
                . 'INNER JOIN moods m2 ON m2.id = tm2.mood_id '
                . 'WHERE tm2.track_id = t.id AND (m2.slug = :mood_slug OR m2.libelle = :mood_label))';
            $params['mood_slug'] = strtolower($filters['mood']);
            $params['mood_label'] = $filters['mood'];
        }

        if (!empty($filters['q'])) {
            $where[] = '(t.titre LIKE :q_titre OR t.artiste LIKE :q_artiste OR t.album LIKE :q_album)';
            $like = '%' . $filters['q'] . '%';
            $params['q_titre'] = $like;
            $params['q_artiste'] = $like;
            $params['q_album'] = $like;
        }

        $sql = 'SELECT t.id FROM tracks t LEFT JOIN genres g ON g.id = t.genre_id';
        if ($where !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }

        $idRows = $this->fetchAll($sql, $params);
        if ($idRows === []) {
            return [];
        }

        $ids = array_map(static fn (array $r): int => (int) $r['id'], $idRows);
        $placeholders = implode(',', array_fill(0, count($ids), '?'));

        $summarySql = 'SELECT * FROM v_tracks_summary WHERE id IN (' . $placeholders . ')';
        $bindValues = $ids;

        if (isset($filters['min_score'])) {
            $summarySql .= ' AND note_moyenne >= ?';
            $bindValues[] = $filters['min_score'];
        }

        $summarySql .= ' ORDER BY note_moyenne DESC, id DESC';

        $stmt = $this->db->prepare($summarySql);
        $stmt->execute($bindValues);

        return array_map([$this, 'formatTrack'], $stmt->fetchAll());
    }

    /**
     * Génère une file ordonnée pour l'Auto-Mix harmonique (tri par BPM progressif puis tonalité Camelot).
     *
     * @return array<int, array<string, mixed>>
     */
    public function getAutoMixQueue(int $limit = 10): array
    {
        $sql = 'SELECT * FROM v_tracks_summary '
            . 'WHERE bpm IS NOT NULL '
            . 'ORDER BY bpm ASC, tonalite_camelot ASC, note_moyenne DESC '
            . 'LIMIT :limit';

        $stmt = $this->db->prepare($sql);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();

        return array_map([$this, 'formatTrack'], $stmt->fetchAll());
    }

    /**
     * Création atomique d'un morceau, de ses moods et de sa note initiale /10.
     *
     * @param array<string, mixed> $trackData
     * @param array<int, int> $moodIds
     * @param array<string, mixed>|null $initialRating
     * @return array<string, mixed>
     */
    public function createWithOptionalRating(
        array $trackData,
        array $moodIds = [],
        ?array $initialRating = null
    ): array {
        $this->db->beginTransaction();

        try {
            $sql = 'INSERT INTO tracks ('
                . 'titre, artiste, album, annee, url_pochette, duree_secondes, genre_id, '
                . 'couleur_dominante, bpm, tonalite_camelot, source_type, source_url'
                . ') VALUES ('
                . ':titre, :artiste, :album, :annee, :url_pochette, :duree_secondes, :genre_id, '
                . ':couleur_dominante, :bpm, :tonalite_camelot, :source_type, :source_url'
                . ')';

            $stmt = $this->db->prepare($sql);
            $stmt->execute([
                'titre' => $trackData['titre'],
                'artiste' => $trackData['artiste'],
                'album' => $trackData['album'] ?? null,
                'annee' => $trackData['annee'] ?? null,
                'url_pochette' => $trackData['url_pochette'] ?? null,
                'duree_secondes' => $trackData['duree_secondes'],
                'genre_id' => $trackData['genre_id'] ?? null,
                'couleur_dominante' => $trackData['couleur_dominante'] ?? null,
                'bpm' => $trackData['bpm'] ?? null,
                'tonalite_camelot' => $trackData['tonalite_camelot'] ?? null,
                'source_type' => $trackData['source_type'] ?? 'deezer',
                'source_url' => $trackData['source_url'] ?? null,
            ]);

            $trackId = (int) $this->db->lastInsertId();

            if ($moodIds !== []) {
                $moodStmt = $this->db->prepare(
                    'INSERT IGNORE INTO track_moods (track_id, mood_id) VALUES (:track_id, :mood_id)'
                );
                foreach ($moodIds as $moodId) {
                    $moodStmt->execute([
                        'track_id' => $trackId,
                        'mood_id' => $moodId,
                    ]);
                }
            }

            if ($initialRating !== null) {
                $ratingModel = new RatingModel($this->db);
                $ratingModel->create([
                    'track_id' => $trackId,
                    'score_sur_10' => (float) $initialRating['score_sur_10'],
                    'coup_de_coeur' => (bool) ($initialRating['coup_de_coeur'] ?? false),
                    'journal_reflexion' => isset($initialRating['journal_reflexion'])
                        ? (string) $initialRating['journal_reflexion']
                        : null,
                    'date_ecoute' => isset($initialRating['date_ecoute'])
                        ? (string) $initialRating['date_ecoute']
                        : null,
                ]);
            }

            $this->db->commit();
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }

        return $this->findById($trackId) ?? ['id' => $trackId];
    }

    /**
     * Normalise les types JSON d'une ligne issue de v_tracks_summary.
     *
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private function formatTrack(array $row): array
    {
        $moodsRaw = isset($row['moods']) ? (string) $row['moods'] : '';
        $moodsList = $moodsRaw !== '' ? explode(', ', $moodsRaw) : [];

        return [
            'id' => (int) $row['id'],
            'titre' => (string) $row['titre'],
            'artiste' => (string) $row['artiste'],
            'album' => $row['album'] !== null ? (string) $row['album'] : null,
            'annee' => $row['annee'] !== null ? (int) $row['annee'] : null,
            'url_pochette' => $row['url_pochette'] !== null ? (string) $row['url_pochette'] : null,
            'duree_secondes' => (int) $row['duree_secondes'],
            'couleur_dominante' => $row['couleur_dominante'] !== null ? (string) $row['couleur_dominante'] : null,
            'bpm' => $row['bpm'] !== null ? (int) $row['bpm'] : null,
            'tonalite_camelot' => $row['tonalite_camelot'] !== null ? (string) $row['tonalite_camelot'] : null,
            'source_type' => (string) $row['source_type'],
            'source_url' => $row['source_url'] !== null ? (string) $row['source_url'] : null,
            'genre_id' => $row['genre_id'] !== null ? (int) $row['genre_id'] : null,
            'genre_nom' => $row['genre_nom'] !== null ? (string) $row['genre_nom'] : null,
            'note_moyenne' => $row['note_moyenne'] !== null ? (float) $row['note_moyenne'] : null,
            'nb_notations' => (int) ($row['nb_notations'] ?? 0),
            'coup_de_coeur' => ((int) ($row['coup_de_coeur'] ?? 0)) === 1,
            'derniere_ecoute' => $row['derniere_ecoute'] !== null ? (string) $row['derniere_ecoute'] : null,
            'moods' => $moodsList,
        ];
    }
}
