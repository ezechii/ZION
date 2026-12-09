<?php

declare(strict_types=1);

namespace Zion\Models;

use PDO;
use Throwable;

/**
 * Modèle principal des morceaux ZION (pagination, création transactionnelle,
 * upsert catalogue mondial Deezer, cache YouTube V2 et ordonnancement Auto-Mix).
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
     * Enregistre ou met à jour dans le Sanctuaire MySQL un titre issu du catalogue mondial Deezer,
     * associe ses ambiances (libellés) et enregistre éventuellement sa note /10.
     *
     * @param array<string, mixed> $trackData
     * @param array<int, string> $moodNames
     * @param array<string, mixed>|null $ratingData
     * @return array<string, mixed>
     */
    public function upsertExternalTrack(
        array $trackData,
        array $moodNames = [],
        ?array $ratingData = null
    ): array {
        $this->db->beginTransaction();

        try {
            $existing = null;
            $deezerId = isset($trackData['deezer_id']) && (int) $trackData['deezer_id'] > 0
                ? (int) $trackData['deezer_id']
                : null;

            if ($deezerId !== null) {
                $existing = $this->fetchOne(
                    'SELECT id FROM tracks WHERE deezer_id = :dz LIMIT 1',
                    ['dz' => $deezerId]
                );
            }

            if ($existing === null) {
                $existing = $this->fetchOne(
                    'SELECT id FROM tracks WHERE LOWER(titre) = LOWER(:t) AND LOWER(artiste) = LOWER(:a) '
                    . 'AND (deezer_id IS NULL OR deezer_id = :dz_chk) LIMIT 1',
                    [
                        't' => (string) $trackData['titre'],
                        'a' => (string) $trackData['artiste'],
                        'dz_chk' => $deezerId,
                    ]
                );
            }

            $genreId = null;
            if (!empty($trackData['genre_nom']) && is_string($trackData['genre_nom'])) {
                $gRow = $this->fetchOne(
                    'SELECT id FROM genres WHERE LOWER(nom) = LOWER(:g) OR LOWER(slug) = LOWER(:g2) LIMIT 1',
                    ['g' => $trackData['genre_nom'], 'g2' => $trackData['genre_nom']]
                );
                if ($gRow !== null) {
                    $genreId = (int) $gRow['id'];
                }
            }

            if ($existing !== null) {
                $trackId = (int) $existing['id'];
                $upd = $this->db->prepare(
                    'UPDATE tracks SET '
                    . 'deezer_id = COALESCE(deezer_id, :deezer_id), '
                    . 'youtube_video_id = COALESCE(youtube_video_id, :yt_id), '
                    . 'url_pochette = COALESCE(url_pochette, :pochette) '
                    . 'WHERE id = :id'
                );
                $upd->execute([
                    'deezer_id' => $deezerId,
                    'yt_id' => $trackData['youtube_video_id'] ?? null,
                    'pochette' => $trackData['url_pochette'] ?? null,
                    'id' => $trackId,
                ]);
            } else {
                $ins = $this->db->prepare(
                    'INSERT INTO tracks ('
                    . 'titre, artiste, album, annee, url_pochette, duree_secondes, genre_id, '
                    . 'couleur_dominante, bpm, source_type, source_url, deezer_id, youtube_video_id'
                    . ') VALUES ('
                    . ':titre, :artiste, :album, :annee, :url_pochette, :duree_secondes, :genre_id, '
                    . ':couleur_dominante, :bpm, :source_type, :source_url, :deezer_id, :yt_id'
                    . ')'
                );
                $ins->execute([
                    'titre' => $trackData['titre'],
                    'artiste' => $trackData['artiste'],
                    'album' => $trackData['album'] ?? null,
                    'annee' => $trackData['annee'] ?? null,
                    'url_pochette' => $trackData['url_pochette'] ?? null,
                    'duree_secondes' => max(30, (int) ($trackData['duree_secondes'] ?? 210)),
                    'genre_id' => $genreId,
                    'couleur_dominante' => $trackData['couleur_dominante'] ?? '#6A4E3B',
                    'bpm' => $trackData['bpm'] ?? null,
                    'source_type' => 'deezer',
                    'source_url' => $trackData['source_url'] ?? null,
                    'deezer_id' => $deezerId,
                    'yt_id' => $trackData['youtube_video_id'] ?? null,
                ]);
                $trackId = (int) $this->db->lastInsertId();
            }

            if ($moodNames !== []) {
                $moodInsert = $this->db->prepare(
                    'INSERT IGNORE INTO track_moods (track_id, mood_id) '
                    . 'SELECT :tid, id FROM moods WHERE LOWER(libelle) = LOWER(:m) OR LOWER(slug) = LOWER(:m2)'
                );
                foreach ($moodNames as $mName) {
                    $trimmedMood = trim($mName);
                    if ($trimmedMood !== '') {
                        $moodInsert->execute([
                            'tid' => $trackId,
                            'm' => $trimmedMood,
                            'm2' => $trimmedMood,
                        ]);
                    }
                }
            }

            if ($ratingData !== null) {
                $ratingModel = new RatingModel($this->db);
                $ratingModel->create([
                    'track_id' => $trackId,
                    'score_sur_10' => (float) $ratingData['score_sur_10'],
                    'coup_de_coeur' => (bool) ($ratingData['coup_de_coeur'] ?? false),
                    'journal_reflexion' => isset($ratingData['journal_reflexion'])
                        ? (string) $ratingData['journal_reflexion']
                        : null,
                    'date_ecoute' => null,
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
     * Recherche un identifiant vidéo YouTube déjà résolu dans `tracks` ou `youtube_resolutions`.
     *
     * @return array{video_id: string, candidates: array<int, string>, resolved_via: string}|null
     */
    public function findCachedYouTubeResolution(?int $trackId, ?int $deezerId, string $cacheKey): ?array
    {
        try {
            if ($trackId !== null && $trackId > 0) {
                $row = $this->fetchOne(
                    'SELECT youtube_video_id FROM tracks WHERE id = :id AND youtube_video_id IS NOT NULL LIMIT 1',
                    ['id' => $trackId]
                );
                if ($row !== null && !empty($row['youtube_video_id'])) {
                    $vid = (string) $row['youtube_video_id'];
                    return ['video_id' => $vid, 'candidates' => [$vid], 'resolved_via' => 'mysql_tracks'];
                }
            }

            if ($deezerId !== null && $deezerId > 0) {
                $row = $this->fetchOne(
                    'SELECT youtube_video_id, candidates_json, resolved_via '
                    . 'FROM youtube_resolutions WHERE deezer_id = :dz LIMIT 1',
                    ['dz' => $deezerId]
                );
                if ($row !== null && !empty($row['youtube_video_id'])) {
                    return $this->decodeCachedResolutionRow($row);
                }
            }

            $normalizedKey = substr($cacheKey, 0, 190);
            $row = $this->fetchOne(
                'SELECT youtube_video_id, candidates_json, resolved_via '
                . 'FROM youtube_resolutions WHERE cache_key = :ck LIMIT 1',
                ['ck' => $normalizedKey]
            );
            if ($row !== null && !empty($row['youtube_video_id'])) {
                return $this->decodeCachedResolutionRow($row);
            }
        } catch (Throwable) {
            return null;
        }

        return null;
    }

    /**
     * Persiste une résolution YouTube dans `youtube_resolutions` et met à jour `tracks` si applicable.
     *
     * @param array<int, string> $candidates
     */
    public function saveCachedYouTubeResolution(
        ?int $trackId,
        ?int $deezerId,
        string $cacheKey,
        string $videoId,
        array $candidates,
        string $resolvedVia
    ): void {
        try {
            $jsonCandidates = json_encode(array_slice($candidates, 0, 5)) ?: null;
            $stmt = $this->db->prepare(
                'INSERT INTO youtube_resolutions '
                . '(cache_key, deezer_id, youtube_video_id, candidates_json, resolved_via) '
                . 'VALUES (:ck, :dz, :vid, :cand, :via) '
                . 'ON DUPLICATE KEY UPDATE youtube_video_id = VALUES(youtube_video_id), '
                . 'candidates_json = VALUES(candidates_json), resolved_via = VALUES(resolved_via)'
            );
            $stmt->execute([
                'ck' => substr($cacheKey, 0, 190),
                'dz' => ($deezerId !== null && $deezerId > 0) ? $deezerId : null,
                'vid' => $videoId,
                'cand' => $jsonCandidates,
                'via' => $resolvedVia,
            ]);

            if ($trackId !== null && $trackId > 0) {
                $upd = $this->db->prepare('UPDATE tracks SET youtube_video_id = :vid WHERE id = :id');
                $upd->execute(['vid' => $videoId, 'id' => $trackId]);
            } elseif ($deezerId !== null && $deezerId > 0) {
                $upd = $this->db->prepare('UPDATE tracks SET youtube_video_id = :vid WHERE deezer_id = :dz');
                $upd->execute(['vid' => $videoId, 'dz' => $deezerId]);
            }
        } catch (Throwable) {
            // Non bloquant si la migration V2 n'a pas encore tourné sur une instance locale ancienne
        }
    }

    /**
     * @param array<string, mixed> $row
     * @return array{video_id: string, candidates: array<int, string>, resolved_via: string}
     */
    private function decodeCachedResolutionRow(array $row): array
    {
        $vid = (string) $row['youtube_video_id'];
        $candidates = [$vid];
        if (!empty($row['candidates_json']) && is_string($row['candidates_json'])) {
            $decoded = json_decode($row['candidates_json'], true);
            if (is_array($decoded) && $decoded !== []) {
                $candidates = array_values(array_map('strval', $decoded));
            }
        }

        return [
            'video_id' => $vid,
            'candidates' => $candidates,
            'resolved_via' => (string) ($row['resolved_via'] ?? 'mysql_cache'),
        ];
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
            'deezer_id' => isset($row['deezer_id']) ? (int) $row['deezer_id'] : null,
            'youtube_video_id' => isset($row['youtube_video_id'])
                ? (string) $row['youtube_video_id']
                : null,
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
