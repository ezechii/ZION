-- ============================================================================
-- ZION V2 — Migration Cache YouTube & Catalogue Mondial Deezer (Ticket ZION-11)
-- Exécuté automatiquement par MySQL 8 après 01_schema.sql et 02_seed.sql
-- ============================================================================

SET NAMES utf8mb4;

-- 1. Table de cache des résolutions YouTube (évite de solliciter le réseau à chaque lecture)
CREATE TABLE IF NOT EXISTS youtube_resolutions (
    cache_key VARCHAR(190) NOT NULL PRIMARY KEY,
    deezer_id BIGINT UNSIGNED NULL,
    youtube_video_id VARCHAR(20) NOT NULL,
    candidates_json VARCHAR(255) NULL,
    resolved_via VARCHAR(32) NOT NULL DEFAULT 'youtube_oembed',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_yt_resolutions_deezer (deezer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Ajout idempotent de `deezer_id` et `youtube_video_id` sur `tracks` (compatible MySQL 8.0)
DROP PROCEDURE IF EXISTS zion_upgrade_tracks_v2;
DELIMITER $$
CREATE PROCEDURE zion_upgrade_tracks_v2()
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tracks' AND COLUMN_NAME = 'deezer_id'
    ) THEN
        ALTER TABLE tracks
            ADD COLUMN deezer_id BIGINT UNSIGNED NULL AFTER source_url,
            ADD CONSTRAINT uq_tracks_deezer_id UNIQUE (deezer_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tracks' AND COLUMN_NAME = 'youtube_video_id'
    ) THEN
        ALTER TABLE tracks
            ADD COLUMN youtube_video_id VARCHAR(20) NULL AFTER deezer_id,
            ADD INDEX idx_tracks_youtube_id (youtube_video_id);
    END IF;
END$$
DELIMITER ;

CALL zion_upgrade_tracks_v2();
DROP PROCEDURE IF EXISTS zion_upgrade_tracks_v2;

-- 3. Pré-remplissage d'identifiants YouTube Audio Officiel / Topic vérifiés sur les classiques
UPDATE tracks SET youtube_video_id = 'btg4BREPFto' WHERE titre = 'Blue in Green' AND artiste = 'Miles Davis' AND youtube_video_id IS NULL;
UPDATE tracks SET youtube_video_id = 'xBvnBzjLJsc' WHERE titre = 'What''s Going On' AND artiste = 'Marvin Gaye' AND youtube_video_id IS NULL;
UPDATE tracks SET youtube_video_id = '2F33K1Qz3kc' WHERE titre = 'TORO' AND artiste = 'Laylow' AND youtube_video_id IS NULL;

-- 4. Mise à jour de la vue `v_tracks_summary` pour exposer `deezer_id` et `youtube_video_id`
CREATE OR REPLACE VIEW v_tracks_summary AS
SELECT
    t.id,
    t.titre,
    t.artiste,
    t.album,
    t.annee,
    t.url_pochette,
    t.duree_secondes,
    t.couleur_dominante,
    t.bpm,
    t.tonalite_camelot,
    t.source_type,
    t.source_url,
    t.deezer_id,
    t.youtube_video_id,
    g.id AS genre_id,
    g.nom AS genre_nom,
    ROUND(AVG(r.score_sur_10), 1) AS note_moyenne,
    COUNT(DISTINCT r.id) AS nb_notations,
    COALESCE(MAX(r.coup_de_coeur), 0) AS coup_de_coeur,
    MAX(r.date_ecoute) AS derniere_ecoute,
    GROUP_CONCAT(DISTINCT m.libelle ORDER BY m.libelle SEPARATOR ', ') AS moods
FROM tracks t
LEFT JOIN genres g ON g.id = t.genre_id
LEFT JOIN ratings r ON r.track_id = t.id
LEFT JOIN track_moods tm ON tm.track_id = t.id
LEFT JOIN moods m ON m.id = tm.mood_id
GROUP BY t.id, g.id, g.nom;
