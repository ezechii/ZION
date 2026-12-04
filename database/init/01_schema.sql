-- ============================================================================
-- ZION — Schéma Relationnel MySQL 8.0 (Ticket ZION-2)
-- Encodage : UTF-8 complet (utf8mb4) | Moteur : InnoDB (intégrité référentielle)
-- Auto-exécuté au premier lancement de Docker Compose (/docker-entrypoint-initdb.d)
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 1. Table `genres` : Familles musicales (Jazz, Roots Reggae, Soul, Samba...)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS genres (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(80) NOT NULL,
    slug VARCHAR(80) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_genres_nom UNIQUE (nom),
    CONSTRAINT uq_genres_slug UNIQUE (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Table `moods` : Vibrations & ambiances émotionnelles du Sanctuaire
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS moods (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    libelle VARCHAR(60) NOT NULL,
    slug VARCHAR(60) NOT NULL,
    couleur_hex CHAR(7) NOT NULL DEFAULT '#D8A45B',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_moods_libelle UNIQUE (libelle),
    CONSTRAINT uq_moods_slug UNIQUE (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Table `tracks` : Catalogue des morceaux + métadonnées DA & Auto-Mix
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tracks (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    titre VARCHAR(180) NOT NULL,
    artiste VARCHAR(150) NOT NULL,
    album VARCHAR(180) NULL,
    annee SMALLINT UNSIGNED NULL,
    url_pochette VARCHAR(512) NULL,
    duree_secondes SMALLINT UNSIGNED NOT NULL,
    genre_id INT UNSIGNED NULL,
    -- Colonnes dédiées à la DA SpatialFlow (halo dynamique) & à l'Auto-Mix harmonique
    couleur_dominante CHAR(7) NULL,
    bpm SMALLINT UNSIGNED NULL,
    tonalite_camelot VARCHAR(4) NULL,
    source_type ENUM('deezer', 'youtube', 'radio_flac', 'local') NOT NULL DEFAULT 'deezer',
    source_url VARCHAR(512) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT chk_tracks_annee CHECK (annee IS NULL OR (annee >= 1900 AND annee <= 2100)),
    CONSTRAINT chk_tracks_duree CHECK (duree_secondes > 0),
    CONSTRAINT chk_tracks_bpm CHECK (bpm IS NULL OR (bpm >= 40 AND bpm <= 240)),
    CONSTRAINT fk_tracks_genre
        FOREIGN KEY (genre_id) REFERENCES genres(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,

    INDEX idx_tracks_genre (genre_id),
    INDEX idx_tracks_artiste (artiste),
    INDEX idx_tracks_titre_artiste (titre, artiste),
    INDEX idx_tracks_automix (bpm, tonalite_camelot)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Table pivot `track_moods` : Relation N-N entre morceaux et moods
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS track_moods (
    track_id INT UNSIGNED NOT NULL,
    mood_id INT UNSIGNED NOT NULL,
    PRIMARY KEY (track_id, mood_id),

    CONSTRAINT fk_track_moods_track
        FOREIGN KEY (track_id) REFERENCES tracks(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_track_moods_mood
        FOREIGN KEY (mood_id) REFERENCES moods(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    INDEX idx_track_moods_mood (mood_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Table `ratings` : Notations /10 (pas de 0.5) & Journal d'introspection
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ratings (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    track_id INT UNSIGNED NOT NULL,
    score_sur_10 DECIMAL(3,1) NOT NULL,
    coup_de_coeur BOOLEAN NOT NULL DEFAULT FALSE,
    journal_reflexion TEXT NULL,
    date_ecoute DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_ratings_score_range CHECK (score_sur_10 >= 0.0 AND score_sur_10 <= 10.0),
    CONSTRAINT chk_ratings_half_step CHECK (MOD(ROUND(score_sur_10 * 10), 5) = 0),
    CONSTRAINT fk_ratings_track
        FOREIGN KEY (track_id) REFERENCES tracks(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    INDEX idx_ratings_track_date (track_id, date_ecoute),
    INDEX idx_ratings_score (score_sur_10),
    INDEX idx_ratings_coup_de_coeur (coup_de_coeur)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Vue `v_tracks_summary` : Synthèse prête pour l'API GET /api/tracks
-- ----------------------------------------------------------------------------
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

SET FOREIGN_KEY_CHECKS = 1;
