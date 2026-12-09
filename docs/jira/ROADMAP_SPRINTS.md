# Roadmap et suivi des Sprints ZION

Suivi complet des 4 sprints planifiés dans [JIRA_BACKLOG_ZION.md](../../JIRA_BACKLOG_ZION.md) et pilotés sur le tableau [GitHub Projects](https://github.com/users/ezechii/projects/1).

## Bilan global

- Tickets livrés : 9 sur 9 (`ZION-1` à `ZION-9`)
- Story Points complétés : 36 Story Points
- Workflow Git appliqué : 1 ticket = 1 branche dédiée + 1 Pull Request vérifiée par la CI GitHub Actions avant merge dans `main`

## Détail par Sprint

### Sprint 1 : fondations, base SQL et CI (13 Story Points)

| Ticket | Titre | Priorité | Story Points | Pull Request | Statut |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `ZION-1` | Conteneurisation Docker Compose (Nginx, PHP 8.3, MySQL 8, Adminer) | P0 | 5 | PR `#11` | Terminé |
| `ZION-2` | Schéma relationnel MySQL 8 (contraintes CHECK `/10`, index) et seed 15 morceaux | P0 | 5 | PR `#12` | Terminé |
| `ZION-3` | Pipeline GitHub Actions CI (PHP, PSR-12, PHPStan, MySQL 8, Docker) | P1 | 3 | PR `#13` (+ fix `#15`) | Terminé |

### Sprint 2 : API REST PHP 8 (10 Story Points)

| Ticket | Titre | Priorité | Story Points | Pull Request | Statut |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `ZION-4` | Routeur et architecture MVC/POO en PHP 8, Singleton PDO, réponses JSON | P1 | 5 | PR `#14` | Terminé |
| `ZION-5` | Endpoints morceaux, notations `/10`, recherche multicritère et Auto-Mix | P0 | 5 | PR `#16` | Terminé |

### Sprint 3 : interface PC plein écran inspirée de SpatialFlow (8 Story Points)

| Ticket | Titre | Priorité | Story Points | Pull Request | Statut |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `ZION-6` | Design System Sanctuaire plein cadre (`100vw × 100vh`) en React + Tailwind + Framer Motion | P1 | 3 | PR `#17` (+ docs `#10`) | Terminé |
| `ZION-7` | Lecteur Web Audio + EQ, pochettes HD (Deezer/iTunes), couleurs extraites via Canvas, paroles LRCLIB et notation `/10` | P0 | 5 | PR `#18` | Terminé |

### Sprint 4 : PWA mobile et documentation finale (5 Story Points)

| Ticket | Titre | Priorité | Story Points | Pull Request | Statut |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `ZION-8` | Manifeste PWA, icônes PNG haute résolution, Service Worker (`sw.js`) et ergonomie mobile | P1 | 3 | PR `#19` | Terminé |
| `ZION-9` | Documentation finale, captures PC/mobile et exports de sprints (`docs/jira/`) | P1 | 2 | PR `#20` | En revue |

## Pistes d'évolution (v2)

- Lecture complète à la demande via lecteur YouTube IFrame ou connecteur OAuth TIDAL (en complément des radios FLAC en direct et des extraits Deezer/iTunes).
- Packaging desktop Windows léger via Tauri v2 à partir du même frontend React.
- Tableau de statistiques d'écoute (`ZION-EPIC-6` : répartition par genres, évolution des notes moyennes et moods dominants).
