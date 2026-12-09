# Base de données ZION (MySQL 8.0)

Les scripts `01_schema.sql` et `02_seed.sql` placés dans `database/init/` sont exécutés automatiquement par MySQL au premier démarrage de Docker Compose (`/docker-entrypoint-initdb.d`).

## Modèle relationnel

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

## Contraintes et indexation

La colonne `ratings.score_sur_10` est protégée par deux contraintes `CHECK` MySQL 8 qui imposent une note comprise entre `0.0` et `10.0` par pas exact de `0.5`. Les clés étrangères utilisent `ON DELETE CASCADE` sur `ratings` et `track_moods`, et `ON DELETE SET NULL` sur `tracks.genre_id`.

Des index sont posés sur `genre_id`, `artiste`, `mood_id`, `score_sur_10` et `(bpm, tonalite_camelot)` pour la recherche multicritère (`ZION-5`) et le tri Auto-Mix. La vue `v_tracks_summary` regroupe pour chaque morceau son genre, sa note moyenne, le nombre de notations, son statut coup de cœur et la liste de ses ambiances.

## Réinitialiser la base en local

```bash
docker compose down -v
docker compose up -d
```
