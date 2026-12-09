# ZION : spécifications Agile et backlog

Projet : ZION (application d'écoute et de notation musicale)
Méthodologie : Agile Scrum / Kanban (suivi sur GitHub Projects)
Notation : échelle de 0.0 à 10.0 par pas de 0.5 point

## Vue d'ensemble des Epics

| Clé Epic | Nom de l'Epic | Description sommaire | Priorité |
| :--- | :--- | :--- | :--- |
| ZION-EPIC-1 | DevOps, Docker et CI/CD | Conteneurisation de la stack complète et tests automatisés. | P0 - Bloquant |
| ZION-EPIC-2 | Modélisation et base SQL | Schéma relationnel (morceaux, genres, notes /10, moods, journal). | P0 - Bloquant |
| ZION-EPIC-3 | Backend API REST PHP 8 | Architecture MVC/POO, endpoints sécurisés et validation stricte. | P1 - Majeur |
| ZION-EPIC-4 | Interface Web Desktop | Interface PC plein cadre inspirée de SpatialFlow, lecteur et notation /10. | P1 - Majeur |
| ZION-EPIC-5 | Application mobile PWA | Version smartphone installable, ergonomie tactile et cache hors ligne. | P2 - Évolution |
| ZION-EPIC-6 | Statistiques et exploration | Statistiques d'écoute, répartition par genres et par ambiances. | P2 - Évolution |

## Backlog détaillé des User Stories

### Sprint 1 : fondations, modélisation et environnement conteneurisé (Semaine 1)
Objectif : lancer l'environnement de développement avec `docker compose up` et initialiser automatiquement la base SQL.

#### ZION-1 : conteneurisation de l'environnement avec Docker Compose
- Type : Task / DevOps | Epic : ZION-EPIC-1 | Priorité : P0 | Estimation : 5 Story Points
- Besoin : lancer Nginx, PHP 8.3-FPM et MySQL 8 avec une seule commande `docker compose up -d` pour garder un environnement identique sur chaque machine.
- Critères d'acceptation :
  - [x] Le fichier `docker-compose.yml` définit `web` (Nginx), `api` (PHP-FPM) et `db` (MySQL 8).
  - [x] Les volumes permettent de modifier le code sans reconstruire les conteneurs en développement.
  - [x] La base s'initialise automatiquement au premier démarrage via `./database/init`.
  - [x] Adminer est accessible sur un port local dédié (`8081`).

#### ZION-2 : conception du schéma relationnel SQL (notation /10)
- Type : Story / Database | Epic : ZION-EPIC-2 | Priorité : P0 | Estimation : 5 Story Points
- Besoin : enregistrer les morceaux avec leurs métadonnées, une note sur 10 par demi-point, des notes personnelles et les ambiances associées.
- Critères d'acceptation :
  - [x] Table `tracks` (`id`, `titre`, `artiste`, `album`, `annee`, `url_pochette`, `duree_secondes`, métadonnées Auto-Mix).
  - [x] Table `genres` (Jazz, Samba / Bossa, Roots Reggae, Soul / Neo-Soul, Ambient, Cinema Score, Hip-Hop / Rap, Afrobeat).
  - [x] Table `moods` (Paix, Solaire, Élévation, Méditatif, Nuit, Énergie).
  - [x] Table `ratings` (`id`, `track_id`, `score_sur_10` en `DECIMAL(3,1)` entre `0.0` et `10.0`, `coup_de_coeur`, `journal_reflexion`, `date_ecoute`).
  - [x] Clés étrangères avec `ON DELETE CASCADE`.
  - [x] Fichier `02_seed.sql` contenant 15 morceaux de départ et leurs annotations.

#### ZION-3 : pipeline d'intégration continue (GitHub Actions)
- Type : Task / DevOps | Epic : ZION-EPIC-1 | Priorité : P1 | Estimation : 3 Story Points
- Besoin : vérifier automatiquement la syntaxe PHP, le style PSR-12, le schéma SQL et la stack Docker à chaque push ou Pull Request vers `main`.
- Critères d'acceptation :
  - [x] Fichier `.github/workflows/ci.yml` configuré.
  - [x] Exécution automatique de `php -l`, `phpcs` (PSR-12), `phpstan` et validation réelle de la base MySQL 8.
  - [x] Badge dynamique CI affiché dans `README.md`.

### Sprint 2 : API REST PHP 8 et logique métier (Semaine 2)
Objectif : disposer d'une API REST documentée et testée automatiquement via HTTP.

#### ZION-4 : routeur et architecture MVC / POO en PHP 8
- Type : Story / Backend | Epic : ZION-EPIC-3 | Priorité : P1 | Estimation : 5 Story Points
- Besoin : structurer le backend en PHP natif orienté objet (sans framework lourd) avec des réponses JSON uniformes.
- Critères d'acceptation :
  - [x] Namespaces PSR-4 (`Zion\Controllers`, `Zion\Models`, `Zion\Config`, `Zion\Core`).
  - [x] Connexion Singleton PDO sécurisée avec requêtes préparées (`EMULATE_PREPARES = false`).
  - [x] Réponses normalisées `{ "status": "success", "data": ... }` ou `{ "status": "error", "message": ... }`.
  - [x] Gestion globale des exceptions et codes HTTP (`200`, `201`, `400`, `404`, `405`, `500`, `503`).

#### ZION-5 : endpoints de gestion des morceaux et notations /10
- Type : Story / Backend | Epic : ZION-EPIC-3 | Priorité : P0 | Estimation : 5 Story Points
- Besoin : lister, ajouter, noter et filtrer les morceaux via l'API.
- Critères d'acceptation :
  - [x] `GET /api/tracks` : liste paginée des morceaux avec note moyenne et moods.
  - [x] `POST /api/tracks` : ajout d'un morceau et de sa note initiale éventuelle.
  - [x] `POST /api/ratings` : enregistrement d'une note avec validation stricte (`0.0` à `10.0`, pas de `0.5`).
  - [x] `GET /api/tracks/search?genre=...&mood=...` : recherche multicritère utilisant les index SQL.

### Sprint 3 : interface Web Desktop inspirée de SpatialFlow (Semaine 3)
Objectif : construire l'interface PC plein cadre avec thème dynamique extrait des pochettes, lecteur audio réel et notation `/10`.

#### ZION-6 : système de design et interface PC plein cadre
- Type : Story / Frontend | Epic : ZION-EPIC-4 | Priorité : P1 | Estimation : 3 Story Points
- Besoin : offrir une interface PC bord à bord (`100vw × 100vh`) qui met les pochettes en valeur, avec accueil noir OLED et lecteur plein écran.
- Critères d'acceptation :
  - [x] Accueil noir OLED, cartes sombres arrondies et mini-lecteur flottant flouté.
  - [x] Effets de flou (`backdrop-filter: blur`) et panneaux flottants arrondis (`32px`).
  - [x] Typographie géométrique lisible (`Plus Jakarta Sans` et `JetBrains Mono`).

#### ZION-7 : lecteur audio, couleurs extraites des pochettes et notation sur 10
- Type : Story / Frontend | Epic : ZION-EPIC-4 | Priorité : P0 | Estimation : 5 Story Points
- Besoin : écouter les extraits ou les radios FLAC en direct, adapter les couleurs du lecteur à la pochette affichée et enregistrer ses notes sur 10.
- Critères d'acceptation :
  - [x] Jauge tactile graduée de `0` à `10` par pas de `0.5` point.
  - [x] Sélecteur de tags d'ambiance (Moods) en pastilles animées.
  - [x] Champ de note personnelle.
  - [x] Sauvegarde asynchrone sans rechargement (`Fetch API`) avec confirmation visuelle.

### Sprint 4 : PWA mobile et documentation finale (Semaine 4)
Objectif : rendre l'application installable sur smartphone et finaliser la documentation du dépôt GitHub.

#### ZION-8 : transformation en PWA (Progressive Web App)
- Type : Story / Mobile | Epic : ZION-EPIC-5 | Priorité : P1 | Estimation : 3 Story Points
- Besoin : installer l'application sur smartphone depuis le navigateur et l'ouvrir en plein écran.
- Critères d'acceptation :
  - [x] Fichier `manifest.json` valide avec icônes haute résolution et couleur de thème.
  - [x] Service Worker (`sw.js`) pour mettre en cache les assets statiques.
  - [x] Adaptation mobile complète (navigation basse accessible au pouce).

#### ZION-9 : documentation finale et captures du suivi de projet
- Type : Story / Docs | Epic : ZION-EPIC-1 | Priorité : P1 | Estimation : 2 Story Points
- Besoin : documenter clairement l'architecture, les commandes Docker et l'avancement du tableau GitHub Projects dans le dépôt.
- Critères d'acceptation :
  - [x] `README.md` complet avec badges, architecture et captures d'écran.
  - [x] Dossier `docs/jira/` contenant la roadmap et le récapitulatif des sprints.

### Sprint 5 : ZION V2, catalogue mondial infini et lecture intégrale Hi-Fi
Objectif : supprimer les extraits de 30 secondes, ouvrir l'accueil sur tout le catalogue mondial et garantir la meilleure qualité audio possible sans blocage.

#### ZION-10 : en-tête épuré et catalogue mondial Deezer en direct
- Type : Story / Frontend | Epic : ZION-EPIC-4 | Priorité : P0 | Estimation : 5 Story Points
- Critères d'acceptation :
  - [x] Suppression du badge `Mode Aperçu · 15 morceaux`.
  - [x] Recherche mondiale instantanée et exploration dynamique des tendances et genres Deezer.

#### ZION-11 : résolveur YouTube PHP 8 / MySQL 8 et sauvegarde Sanctuaire
- Type : Task / Backend | Epic : ZION-EPIC-3 | Priorité : P0 | Estimation : 5 Story Points
- Critères d'acceptation :
  - [x] Table `youtube_resolutions` et colonnes `deezer_id` / `youtube_video_id` (`03_v2_youtube_cache.sql`).
  - [x] Endpoints `GET /api/resolve/youtube` et `POST /api/tracks/upsert-external` validés en CI.

#### ZION-12 : moteur hybride YouTube IFrame intégral et radios FLAC
- Type : Story / Frontend | Epic : ZION-EPIC-4 | Priorité : P0 | Estimation : 8 Story Points
- Critères d'acceptation :
  - [x] Lecture intégrale sur toute la durée réelle des titres, redirection automatique `127.0.0.1 -> localhost` et scoring studio.

#### ZION-13 : expérience 100 % musique et persistance immédiate du Like
- Type : Story / Frontend | Epic : ZION-EPIC-4 | Priorité : P1 | Estimation : 5 Story Points
- Critères d'acceptation :
  - [x] Suppression complète des options de clip vidéo au profit du focus audio.
  - [x] Enregistrement direct dans `Réécouter · Sanctuaire` au clic sur `Like` (`Aimé`) et clé YouTube API optionnelle dans `⋮`.

#### ZION-14 : moteur multi-sources anti-blocage, import FLAC/WAV et Auto-Mix V2
- Type : Story / Frontend & Docs | Epic : ZION-EPIC-4 | Priorité : P1 | Estimation : 5 Story Points
- Critères d'acceptation :
  - [x] Vérification `/embed/` sur 2 passes, flux Audius 320 kbps prioritaire quand disponible et import local `.flac`/`.wav`.
  - [x] File Auto-Mix V2 dynamique avec fondu sonore doux et mise à jour finale de `README.md`.

#### ZION-15 : pages Artiste & Album, mode pochette seule et barres iTunes
- Type : Story / Frontend | Epic : ZION-EPIC-4 | Priorité : P1 | Estimation : 5 Story Points
- Critères d'acceptation :
  - [x] Pages dédiées Artiste (portrait, titres populaires, discographie) et Album (pochette, liste ordonnée des morceaux, lecture séquentielle et aléatoire).
  - [x] Mode **Pochette seule** activable en plein écran (`NowPlayingView`) et barres de progression/volume translucides façon Apple Music / iTunes.

## Matrice d'avancement

| Statut | Signification | Tickets associés |
| :--- | :--- | :--- |
| À faire (To Do) | Spécifié, prêt à être codé | *(Aucun)* |
| En cours (In Progress) | En cours de développement | *(Aucun)* |
| En revue (Code Review) | Pull Request ouverte, en attente de validation | *(Aucun)* |
| Terminé (Done) | Mergé sur `main`, testé en CI | ZION-1 à ZION-15 |
