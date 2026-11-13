# 🦁 ZION — Spécifications Agile & Backlog Jira

**Nom du Projet :** ZION (Sanctuaire Musical & Visuel)  
**Philosophie :** *A Safeplace of Sound and Peace* (Inspiré des valeurs de paix, d'harmonie et d'élévation spirituelle rastafari).  
**Méthodologie :** Agile Scrum / Kanban  
**Système de Notation :** Échelle sur 10 (avec demi-points, ex: 9.5 / 10).

---

## 🎯 Vue d'Ensemble des Epics

| Clé Epic | Nom de l'Epic | Description Sommaire | Priorité |
| :--- | :--- | :--- | :--- |
| **ZION-EPIC-1** | 🐳 **DevOps, Docker & CI/CD** | Conteneurisation de la stack complète et pipeline de tests automatisés. | P0 - Bloquant |
| **ZION-EPIC-2** | 🗄️ **Modélisation & Base SQL** | Schéma relationnel (morceaux, artistes, notes /10, moods, journal). | P0 - Bloquant |
| **ZION-EPIC-3** | 🐘 **Backend API REST PHP 8+** | Architecture MVC/POO, endpoints sécurisés, validation stricte. | P1 - Majeur |
| **ZION-EPIC-4** | 💻 **Expérience Web Desktop "Safeplace"** | Interface PC épurée, glassmorphism, lecteur & notation immersive. | P1 - Majeur |
| **ZION-EPIC-5** | 📱 **Expérience Mobile PWA** | Application smartphone installable, gestures tactiles, mode déconnecté. | P2 - Évolution |
| **ZION-EPIC-6** | 📊 **Analytics & Exploration de Genres** | Statistiques d'écoute, répartition par genres et ambiances. | P2 - Évolution |

---

## 📋 Backlog Détaillé des User Stories (Prêtes à importer dans Jira)

### SPRINT 1 : Fondations, Modélisation & Environnement Conteneurisé (Semaine 1)
*Objectif du Sprint : Avoir l'environnement de dev opérationnel en 1 commande `docker compose up` et la base SQL provisionnée.*

#### 🎫 ZION-1 : Conteneurisation de l'environnement avec Docker Compose
- **Type :** Task / DevOps
- **Epic :** ZION-EPIC-1
- **Priorité :** Highest (P0)
- **Estimation :** 5 Story Points
- **Description :**
  > En tant que développeur, je veux lancer l'intégralité des services du projet (serveur Web Nginx, moteur PHP 8.2+ et base de données MySQL/PostgreSQL) avec une seule commande `docker compose up -d` pour garantir la portabilité et la reproductibilité du projet.
- **Critères d'Acceptation :**
  - [ ] Le fichier `docker-compose.yml` définit 3 services : `web` (Nginx), `api` (PHP-FPM) et `db` (MySQL ou PostgreSQL).
  - [ ] Les volumes sont configurés pour permettre le rechargement à chaud du code sans redémarrer les conteneurs.
  - [ ] Le service de base de données initialise automatiquement le schéma au premier lancement.
  - [ ] Un conteneur d'administration légère de base de données (Adminer / phpMyAdmin) est disponible sur un port local dédié.

#### 🎫 ZION-2 : Conception du schéma relationnel SQL (Notation /10 & Safeplace)
- **Type :** Story / Database
- **Epic :** ZION-EPIC-2
- **Priorité :** Highest (P0)
- **Estimation :** 5 Story Points
- **Description :**
  > En tant qu'utilisateur mélomane, je veux que la base de données enregistre mes morceaux avec leurs métadonnées, une note précise sur 10, mes impressions personnelles et les vibrations/moods associés.
- **Critères d'Acceptation :**
  - [ ] Table `tracks` : id, titre, artiste, album, année, url_pochette, duree_secondes.
  - [ ] Table `genres` : id, nom (Jazz, Samba, Roots Reggae, Soul, Ambient, Cinema Score...).
  - [ ] Table `moods` : id, libelle (Paix, Solaire, Élévation, Méditatif, Nuit, Énergie).
  - [ ] Table `ratings` : id, track_id, score_sur_10 (DECIMAL 3,1 entre 0.0 et 10.0), coup_de_coeur (BOOLEAN), journal_reflexion (TEXT), date_ecoute (DATETIME).
  - [ ] Clés étrangères avec intégrité référentielle (`ON DELETE CASCADE`).
  - [ ] Fichier `seed.sql` contenant un jeu d'essai de 15 morceaux cultes et leurs annotations.

#### 🎫 ZION-3 : Pipeline d'Intégration Continue (GitHub Actions CI)
- **Type :** Task / DevOps
- **Epic :** ZION-EPIC-1
- **Priorité :** High (P1)
- **Estimation :** 3 Story Points
- **Description :**
  > En tant qu'ingénieur qualité, je veux qu'à chaque commit ou pull request sur la branche `main`, un workflow GitHub Actions vérifie la syntaxe PHP (linter), l'intégrité du schéma SQL et le build du frontend.
- **Critères d'Acceptation :**
  - [ ] Fichier `.github/workflows/ci.yml` configuré.
  - [ ] Exécution automatique du linter PHP (PHP_CodeSniffer ou PHPStan) et validation du schéma SQL.
  - [ ] Affichage d'un badge dynamique `CI: Passing` dans le README principal du dépôt.

---

### SPRINT 2 : API REST PHP 8 & Moteur Métier (Semaine 2)
*Objectif du Sprint : Disposer d'une API RESTful complète documentée et testable via curl / Postman.*

#### 🎫 ZION-4 : Routeur et Architecture MVC / POO en PHP 8
- **Type :** Story / Backend
- **Epic :** ZION-EPIC-3
- **Priorité :** High (P1)
- **Estimation :** 5 Story Points
- **Description :**
  > En tant que développeur, je veux une structure orientée objet propre en PHP natif (ou micro-routeur MVC sans framework lourd) pour acheminer les requêtes HTTP vers les bons contrôleurs avec renvoi de réponses JSON normalisées.
- **Critères d'Acceptation :**
  - [ ] Architecture propre avec namespaces PHP (`Zion\Controllers`, `Zion\Models`, `Zion\Config`).
  - [ ] Gestionnaire de connexion singleton sécurisé PDO avec requêtes préparées systématiques.
  - [ ] Format de réponse standardisé : `{ "status": "success", "data": ... }` ou `{ "status": "error", "message": ... }`.
  - [ ] Gestion globale des exceptions et codes de statut HTTP (200, 201, 400, 404, 500).

#### 🎫 ZION-5 : Endpoints de gestion des Morceaux et Notations /10
- **Type :** Story / Backend
- **Epic :** ZION-EPIC-3
- **Priorité :** Highest (P0)
- **Estimation :** 5 Story Points
- **Description :**
  > En tant qu'utilisateur, je veux pouvoir lister, ajouter, noter et filtrer mes morceaux via l'API.
- **Critères d'Acceptation :**
  - [ ] `GET /api/tracks` : Renvoie la liste paginée des morceaux avec leur note moyenne et moods.
  - [ ] `POST /api/tracks` : Ajoute un morceau et sa note sur 10 initiale.
  - [ ] `POST /api/ratings` : Enregistre une note (vérification stricte : note comprise entre 0.0 et 10.0).
  - [ ] `GET /api/tracks/search?genre=...&mood=...` : Recherche multicritère optimisée par index SQL.

---

### SPRINT 3 : Interface Web Desktop "Safeplace" (Semaine 3)
*Objectif du Sprint : Créer une interface PC immersive, apaisante et ergonomique inspirée de Spatial Flow.*

#### 🎫 ZION-6 : Système de Design "Sanctuaire" (Glassmorphism & Couleurs Organiques)
- **Type :** Story / Frontend
- **Epic :** ZION-EPIC-4
- **Priorité :** High (P1)
- **Estimation :** 3 Story Points
- **Description :**
  > En tant qu'utilisateur, je veux plonger dans un univers visuel reposant, élégant et soigné, loin du stress du quotidien, mettant en valeur les pochettes et les vibrations musicales.
- **Critères d'Acceptation :**
  - [ ] Palette de couleurs inspirée de la terre et de la sérénité (fonds anthracites profonds, touches or chaleureux, vert sauge doux).
  - [ ] Effets de flou d'arrière-plan (*backdrop-filter: blur*), cartes en relief doux.
  - [ ] Typographie moderne et fluide, lisible et aérée.

#### 🎫 ZION-7 : Lecteur / Visualiseur & Modal de Notation sur 10
- **Type :** Story / Frontend
- **Epic :** ZION-EPIC-4
- **Priorité :** Highest (P0)
- **Estimation :** 5 Story Points
- **Description :**
  > En tant qu'utilisateur, je veux noter un morceau via une jauge interactive fluide de 0 à 10 et rédiger mes ressentis de paix intérieure.
- **Critères d'Acceptation :**
  - [ ] Slider / Jauge tactile fluide graduée de 0 à 10 avec pas de 0.5 point.
  - [ ] Sélecteur de tags d'ambiance (Moods) en pastilles animées.
  - [ ] Champ de réflexion personnelle ("Ce que cette écoute m'inspire").
  - [ ] Sauvegarde asynchrone sans rechargement de page (Fetch API) avec animation de confirmation douce.

---

### SPRINT 4 : PWA Mobile & Finalisation Vitrine (Semaine 4)
*Objectif du Sprint : Rendre l'application installable sur smartphone et documenter la vitrine GitHub.*

#### 🎫 ZION-8 : Transformation en PWA (Progressive Web App Installable)
- **Type :** Story / Mobile
- **Epic :** ZION-EPIC-5
- **Priorité :** High (P1)
- **Estimation :** 3 Story Points
- **Description :**
  > En tant qu'utilisateur, je veux installer l'application sur mon smartphone via "Ajouter à l'écran d'accueil" et l'ouvrir en plein écran comme une application native.
- **Critères d'Acceptation :**
  - [ ] `manifest.json` valide avec icônes haute résolution et couleur de thème.
  - [ ] Service Worker (`sw.js`) gérant la mise en cache des assets statiques pour un affichage instantané.
  - [ ] Responsive design 100 % adapté aux écrans mobiles (navigation basse en pouce, ergonomie tactile).

#### 🎫 ZION-9 : Documentation Vitrine & Export Jira pour Recruteurs
- **Type :** Story / Docs & Showcase
- **Epic :** ZION-EPIC-1
- **Priorité :** High (P1)
- **Estimation :** 2 Story Points
- **Description :**
  > En tant que candidat en recherche de stage et d'alternance, je veux que le dépôt GitHub présente des captures du tableau Jira, l'architecture technique, les commandes Docker et les principes de conception pour impressionner les recruteurs.
- **Critères d'Acceptation :**
  - [ ] README.md exhaustif avec badges, schéma d'architecture et captures d'écran.
  - [ ] Dossier `docs/jira/` contenant la roadmap et les exports de sprints.

---

## 📈 Tableau de Bord de Suivi de Progression (Matrice d'Avancement)

| Statut | Signification | Tickets associés |
| :--- | :--- | :--- |
| 🔴 **À faire (To Do)** | Spécifié, prêt à être codé | ZION-1, ZION-2, ZION-3, ZION-4, ZION-5, ZION-6, ZION-7, ZION-8, ZION-9 |
| 🟡 **En cours (In Progress)** | En cours de développement | *(Aucun pour l'instant)* |
| 🔵 **En revue / Test (Code Review)** | Code terminé, vérification des critères | *(Aucun)* |
| 🟢 **Terminé (Done)** | Livré, testé et validé | *(Aucun)* |
