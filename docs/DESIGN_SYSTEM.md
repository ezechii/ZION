# ZION — Direction Artistique & Architecture Produit

Ce document fige les choix validés de **Direction Artistique (DA)** et d'architecture avant le démarrage du **Sprint 1** (`ZION-1` Docker Compose & `ZION-2` Schéma SQL).

## 1. Identité Visuelle (Inspirée de SpatialFlow, adaptée au PC haute définition)
- **Plein cadre absolu (`100vw × 100vh`) — AUCUN container externe :** toute la page / fenêtre prend 100 % du viewport bord à bord (zéro marge grise, zéro boîte englobante).
- **Accueil & Navigation — Noir pur OLED (`#000000`) :**
  - Contraste maximal pour faire ressortir les pochettes d'album.
  - Cartes sombres ultra-arrondies (`#141210`, `border-radius: 20px–24px`), barre de recherche pilule.
  - **Mini-lecteur flottant** en pilule floutée (`backdrop-filter: blur`) teintée par la pochette en cours.
- **Lecteur Plein Écran (`NOW PLAYING`) — Immersif & Épuré :**
  - Fond dégradé plein cadre (`Fluid` animé ou `Static`) extrait dynamiquement des couleurs dominantes de la pochette.
  - **Grande pochette carrée centrée** (`360–420px` sur PC HD/QHD), coins arrondis (`28px`), ombre portée douce et profonde.
  - **Typographie expressive géométrique** (sans-serif bold moderne, sans serif vieillot).
  - **Proportions PC maîtrisées :** contrôles de transport compacts et fins (squircle Play/Pause ~`54px` dans la couleur d'accent de la pochette, Prev/Next ~`42px`, shuffle/repeat à gauche, volume desktop à droite, barre de progression fine qui s'épaissit au survol + badge qualité centré).
  - **Zéro surcharge :** le menu `⋯` (options audio, `Fluid/Static`, EQ), la notation `/10`, les *Moods*, le journal d'écoute, les `Lyrics` (LRCLIB) et la file `Auto-Mix` s'ouvrent dans un **panneau flottant aux coins très arrondis (`32px`)**, teinté dynamiquement dans la nuance sombre de la pochette (verre dépoli doux, tuiles arrondies, zéro rectangle dur).

## 2. Expérience Produit & Audio
- **Ouverture intelligente :** suggestions personnalisées ("Recommandés pour ta session") calculées depuis les notes `/10`, les *moods*, l'historique SQL et des APIs de similarité gratuites (Last.fm / ListenBrainz).
- **Auto-Mix harmonique :** ordonnancement par **BPM** et **tonalité (roue de Camelot)** + fondu fluide Dual-Deck Web Audio API sur les flux compatibles (et flux live FLAC audiophiles en mode *Café Jazz Live*).
- **Sources audio modulaires (Pattern Adapter, zéro abonnement payant requis) :**
  - **Webradios Audiophiles FLAC** (mode *Café Jazz Live* sans compte).
  - **Deezer Public API / iTunes** (recherche, pochettes HD, extraits) + **LRCLIB** (paroles).
  - **YouTube IFrame** (lecture complète légale à la demande).

## 3. Stack Technique retenue
- **Frontend (Sprint 3 & 4) :** Web App Plein Écran + **PWA** installable (PC & Mobile) en **React + Vite + Tailwind CSS + Framer Motion** (emballable plus tard en `.exe` Windows via **Tauri v2** sans réécrire l'UI).
- **Backend & Infra (Sprint 1 & 2 — Priorités P0) :** **Docker Compose** (Nginx, PHP 8.2+ FPM, **MySQL 8**, Adminer) + **API REST PHP 8 POO/MVC** + **GitHub Actions CI**.
