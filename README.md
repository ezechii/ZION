# ZION

[![CI](https://github.com/ezechii/ZION/actions/workflows/ci.yml/badge.svg)](https://github.com/ezechii/ZION/actions/workflows/ci.yml)
![Docker](https://img.shields.io/badge/Docker-Compose-blue?logo=docker)
![PHP](https://img.shields.io/badge/PHP-8.3-777BB4?logo=php)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql)
![Frontend](https://img.shields.io/badge/React-Vite%20%2B%20Tailwind%20%2B%20PWA-5A0FC8)

ZION est une application web (PC plein écran et mobile PWA) conçue pour écouter de la musique au calme, découvrir des radios FLAC en direct et tenir un carnet de notation sur 10 par demi-points. L'interface reprend l'ergonomie épurée de SpatialFlow : accueil noir OLED, lecteur plein écran dont les couleurs sont extraites en direct des pixels de chaque pochette, et panneaux flottants arrondis ouverts à la demande.

## Aperçu de l'application

### Version PC plein écran (`1440×900`)

| Lecteur plein écran (couleurs extraites de la pochette) | Adaptation automatique par album |
| :---: | :---: |
| ![Lecteur plein écran sur TORO de Laylow](./docs/screenshots/desktop-player-toro.png) | ![Lecteur plein écran sur What's Going On de Marvin Gaye](./docs/screenshots/desktop-player-marvin.png) |

| Accueil OLED noir et radios Café Jazz Live | Panneau flottant de notation sur 10 |
| :---: | :---: |
| ![Accueil OLED noir](./docs/screenshots/desktop-home.png) | ![Panneau de notation sur 10](./docs/screenshots/desktop-rating.png) |

### Version mobile PWA (`390×844`)

| Accueil mobile et barre basse | Lecteur tactile plein écran | Bottom-sheet de notation |
| :---: | :---: | :---: |
| ![Accueil mobile](./docs/screenshots/mobile-home.png) | ![Lecteur mobile](./docs/screenshots/mobile-player.png) | ![Notation mobile](./docs/screenshots/mobile-rating.png) |

## Architecture technique

```mermaid
flowchart LR
    UI["Frontend React + Vite + PWA (Tailwind, Framer Motion, Web Audio API)"] --> Nginx["Nginx 1.27 (Port 8080)"]
    Nginx --> API["API REST PHP 8.3-FPM (MVC / POO, PDO)"]
    API --> DB["MySQL 8.0 (5 tables + vue v_tracks_summary)"]
    Adminer["Adminer (Port 8081)"] --> DB
    UI -.-> Ext["Sources externes : Deezer, iTunes, LRCLIB, FIP Jazz, Radio Paradise FLAC"]
```

```text
Zion/
├── docker/
│   ├── nginx/                     # Build multi-stage Node 22 -> Nginx 1.27 + default.conf
│   └── php/                       # Image PHP 8.3-FPM Alpine + php.ini
├── api/
│   ├── composer.json              # Autoload PSR-4 (Zion\ -> src/)
│   ├── public/index.php           # Front Controller, CORS, gestion globale des exceptions
│   └── src/                       # Config (Database PDO), Core (Router, Request), Models, Controllers
├── database/
│   ├── init/01_schema.sql         # Schéma MySQL 8 (CHECK 0.0-10.0 par 0.5, FK CASCADE, index)
│   ├── init/02_seed.sql           # 8 genres, 6 moods et 15 morceaux de départ
│   └── README.md                  # Diagramme ER Mermaid et contraintes
├── frontend/
│   ├── public/                    # manifest.json, sw.js, icônes PNG PWA
│   └── src/                       # Composants React, moteur Web Audio EQ, extracteur de couleurs Canvas
├── docs/
│   ├── DESIGN_SYSTEM.md           # Direction artistique et choix techniques
│   ├── screenshots/               # Captures réelles PC et mobile
│   └── jira/                      # Roadmap des sprints et export CSV du backlog
├── .github/workflows/ci.yml       # CI : PHP 8.3 (PSR-12, PHPStan), MySQL 8, Docker E2E, build PWA
├── docker-compose.yml
└── JIRA_BACKLOG_ZION.md
```

## Endpoints de l'API REST

| Méthode | Route | Rôle |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Vérifie PHP 8.3, la connexion MySQL et le nombre de morceaux en base |
| `GET` | `/api/tracks?page=1&limit=10` | Liste paginée des morceaux avec note moyenne, coup de cœur et ambiances |
| `GET` | `/api/tracks/{id}` | Détail d'un morceau et historique complet de ses notations |
| `POST` | `/api/tracks` | Ajoute un morceau (avec moods et note initiale en transaction SQL) |
| `GET` | `/api/tracks/search?genre=...&mood=...&q=...` | Recherche multicritère appuyée sur les index SQL |
| `GET` | `/api/tracks/automix?limit=10` | File de lecture ordonnée par BPM et tonalité Camelot |
| `POST` | `/api/ratings` | Enregistre une note validée (`0.0` à `10.0`, pas exact de `0.5`) |
| `GET` | `/api/genres` et `/api/moods` | Listes de référence pour les filtres de l'interface |

## Démarrage rapide

### Stack complète avec Docker Compose

```bash
docker compose up -d --build
```

- Application web et PWA : `http://localhost:8080`
- Diagnostic API : `http://localhost:8080/api/health`
- Administration SQL (Adminer) : `http://localhost:8081`

### Développement frontend seul (rechargement à chaud)

```bash
cd frontend
npm install
npm run dev
```

L'interface démarre sur `http://localhost:5173` (avec proxy `/api` vers `http://localhost:8080`, et jeu de données local de repli si Docker n'est pas lancé).

## Suivi Agile et intégration continue

Chaque ticket a été développé sur sa propre branche, relu par Pull Request et vérifié par GitHub Actions (lint PHP 8.3, PSR-12, PHPStan niveau 5, exécution réelle du schéma MySQL 8, tests HTTP sur la stack Docker et validation du build PWA).

- Roadmap et bilan des 4 sprints : [docs/jira/ROADMAP_SPRINTS.md](./docs/jira/ROADMAP_SPRINTS.md)
- Export CSV du backlog : [docs/jira/backlog_export.csv](./docs/jira/backlog_export.csv)
- Spécifications détaillées : [JIRA_BACKLOG_ZION.md](./JIRA_BACKLOG_ZION.md)
- Direction artistique : [docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md)
- Tableau GitHub Projects : https://github.com/users/ezechii/projects/1

## Auteur

Ezéchiel DJEBE, élève-ingénieur à l'ISEP (Paris).

- [GitHub](https://github.com/ezechii)
- [LinkedIn](https://www.linkedin.com/in/ezechiel-djebe-b19918226/)
