# ZION

[![CI](https://github.com/ezechii/ZION/actions/workflows/ci.yml/badge.svg)](https://github.com/ezechii/ZION/actions/workflows/ci.yml)
![Docker](https://img.shields.io/badge/Docker-Compose-blue?logo=docker)
![PHP](https://img.shields.io/badge/PHP-8.3-777BB4?logo=php)
![SQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql)
![Frontend](https://img.shields.io/badge/React-Vite%20%2B%20Tailwind-5A0FC8)

ZION est une application web (PC plein écran et mobile PWA) pensée pour découvrir de la musique au calme, écouter des radios FLAC en direct et tenir un carnet d'écoute personnel. Elle s'inspire de l'interface épurée de SpatialFlow (accueil noir OLED, lecteur plein écran dont les couleurs suivent la pochette). Chaque morceau peut être noté sur 10 par demi-points, associé à des ambiances et accompagné d'une courte note d'écoute.

## Architecture du dépôt

```text
Zion/
├── docker/                        # Nginx (build Vite multi-stage), PHP 8.3-FPM
├── api/                           # API REST PHP 8.3 (MVC, POO, PDO)
├── database/                      # Schéma MySQL 8 et seed de 15 morceaux
├── frontend/                      # Interface React, Vite, Tailwind et Framer Motion
├── docs/                          # Direction artistique et suivi de projet
│   └── DESIGN_SYSTEM.md
├── docker-compose.yml
└── JIRA_BACKLOG_ZION.md           # Backlog des Epics et User Stories
```

## Démarrage rapide

```bash
docker compose up -d --build
```

L'application est ensuite accessible sur `http://localhost:8080`, l'API répond sur `http://localhost:8080/api/health`, et Adminer est disponible sur `http://localhost:8081`.

Pour lancer uniquement l'interface en développement avec rechargement à chaud :

```bash
cd frontend
npm install
npm run dev
```

## Suivi du projet

Le développement avance ticket par ticket sur le tableau GitHub Projects (branches dédiées, Pull Requests, vérifications automatiques GitHub Actions).

- Backlog complet : [JIRA_BACKLOG_ZION.md](./JIRA_BACKLOG_ZION.md)
- Direction artistique et choix techniques : [docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md)
- Documentation SQL : [database/README.md](./database/README.md)

## Auteur

Ezéchiel DJEBE, élève-ingénieur à l'ISEP (Paris).

- [GitHub](https://github.com/ezechii)
- [LinkedIn](https://www.linkedin.com/in/ezechiel-djebe-b19918226/)
