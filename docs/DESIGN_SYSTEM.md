# Direction artistique et architecture de ZION

## 1. Interface et identité visuelle

L'interface s'inspire de SpatialFlow et s'adapte aux écrans PC haute définition. Chaque vue occupe tout le viewport (`100vw × 100vh`) bord à bord, sans boîte ni marge extérieure.

L'écran d'accueil utilise un fond noir OLED (`#000000`) pour laisser ressortir les pochettes d'album. Les cartes de morceaux sont sombres (`#141210`) avec des coins arrondis (`20px` à `24px`), complétées par une barre de recherche en pilule et un mini-lecteur flottant flouté (`backdrop-filter: blur`) teinté par le morceau en cours.

Le lecteur plein écran (`NOW PLAYING`) affiche une grande pochette carrée centrée (`290px` à `420px` selon la hauteur d'écran, coins de `28px`) devant un dégradé calculé directement depuis les pixels de la pochette. L'utilisateur peut basculer entre un fond `Fluid` (orbes en mouvement lent) et un fond `Static`. Les contrôles sont dimensionnés pour un usage PC à la souris : boutons précédent et suivant compacts (`44px`), bouton lecture/pause (`56px`) dans la couleur d'accent de l'album, shuffle et repeat à gauche, curseur de volume à droite, et barre de progression fine au-dessus.

Le menu `⋯` (égaliseur, choix `Fluid`/`Static`, métadonnées), la notation `/10`, les ambiances, les paroles et la file Auto-Mix s'ouvrent uniquement à la demande dans un panneau flottant aux coins arrondis (`32px`), teinté dans la nuance sombre de la pochette.

## 2. Fonctionnalités audio

- Suggestions à l'ouverture à partir des notes `/10`, des ambiances et de l'historique stocké en base.
- Tri Auto-Mix par BPM et tonalité (roue de Camelot) pour enchaîner les morceaux sans rupture brusque.
- Écoute directe de radios audiophiles FLAC gratuites (*Mother Earth Jazz*, *Radio Paradise Mellow* et *World/Etc*), sans compte requis.
- Enrichissement automatique des pochettes HD et extraits audio via Deezer et iTunes (avec vérification stricte de l'artiste), et récupération des paroles via LRCLIB.
- Traitement Web Audio API avec égaliseur 3 profils (*Studio Neutre*, *Warm Jazz Club*, *Late Night Bass*) et visualiseur discret.

## 3. Stack technique

Le frontend est développé en React, Vite, Tailwind CSS et Framer Motion, prévu pour tourner en application web plein écran et en PWA installable sur PC et mobile (avec la possibilité de l'emballer plus tard en `.exe` Windows via Tauri v2).

Le backend repose sur Docker Compose (Nginx avec build multi-stage Node 22, PHP 8.3-FPM, MySQL 8.0 et Adminer), une API REST PHP 8 en MVC/POO, et un pipeline GitHub Actions (lint PHP, PSR-12, PHPStan, validation MySQL 8 et tests HTTP sur la stack Docker).
