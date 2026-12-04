# Base de données ZION (MySQL 8.0)

Ce dossier contient le schéma relationnel (`01_schema.sql`) et le jeu d'essai initial (`02_seed.sql`) montés automatiquement dans `/docker-entrypoint-initdb.d` au premier lancement de Docker Compose.

## Modèle Relationnel (ER)

```mermaid
erDiagram
    genres ||--o{ tracks : "classe"
    tracks ||--o{ ratings : "recoit"
    tracks ||--o{ track_moods : "associe"
    moods  ||--o{ track_moods : "qualifie"

    genres {
        int id PK
        varchar nom UK
        varchar slug UK
    }
    moods {
        int id PK
        varchar libelle UK
        varchar slug UK
        char couleur_hex
    }
    tracks {
        int id PK
        varchar titre
        varchar artiste
        varchar album
        smallint annee
        varchar url_pochette
        smallint duree_secondes
        int genre_id FK
        char couleur_dominante
        smallint bpm
        varchar tonalite_camelot
        enum source_type
        varchar source_url
    }
    track_moods {
        int track_id PK,FK
        int mood_id PK,FK
    }
    ratings {
        int id PK
        int track_id FK
        decimal score_sur_10
        boolean coup_de_coeur
        text journal_reflexion
        datetime date_ecoute
    }
```

## Garanties d'intégrité intégrées
- **Notation stricte sur 10 par demi-point :** contraintes `CHECK` sur `ratings.score_sur_10` (`0.0` à `10.0`, multiple exact de `0.5`).
- **Intégrité référentielle :** `ON DELETE CASCADE` sur `ratings` et `track_moods` ; `ON DELETE SET NULL` sur `tracks.genre_id`.
- **Indexation ciblée :** index sur `genre_id`, `artiste`, `mood_id`, `score_sur_10` et `(bpm, tonalite_camelot)` pour accélérer la recherche multicritère (`ZION-5`) et l'ordonnancement Auto-Mix.
- **Vue `v_tracks_summary` :** agrège directement la note moyenne, le nombre de notations, le statut coup de cœur et les moods de chaque morceau.

## Réinitialiser la base en local (Docker)
```bash
docker compose down -v
docker compose up -d
```
