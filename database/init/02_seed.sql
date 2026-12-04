-- ============================================================================
-- ZION — Jeu d'essai initial : Genres, Moods & 15 Morceaux Cultes (ZION-2)
-- ============================================================================

SET NAMES utf8mb4;

-- ----------------------------------------------------------------------------
-- 1. Genres musicaux
-- ----------------------------------------------------------------------------
INSERT INTO genres (id, nom, slug) VALUES
    (1, 'Jazz', 'jazz'),
    (2, 'Samba / Bossa', 'samba-bossa'),
    (3, 'Roots Reggae', 'roots-reggae'),
    (4, 'Soul / Neo-Soul', 'soul-neo-soul'),
    (5, 'Ambient', 'ambient'),
    (6, 'Cinema Score', 'cinema-score'),
    (7, 'Hip-Hop / Rap', 'hip-hop-rap'),
    (8, 'Afrobeat', 'afrobeat');

-- ----------------------------------------------------------------------------
-- 2. Moods (Vibrations du Sanctuaire)
-- ----------------------------------------------------------------------------
INSERT INTO moods (id, libelle, slug, couleur_hex) VALUES
    (1, 'Paix', 'paix', '#7FA686'),
    (2, 'Solaire', 'solaire', '#E8B948'),
    (3, 'Élévation', 'elevation', '#A78BFA'),
    (4, 'Méditatif', 'meditatif', '#60A5FA'),
    (5, 'Nuit', 'nuit', '#3A6B9C'),
    (6, 'Énergie', 'energie', '#FF8547');

-- ----------------------------------------------------------------------------
-- 3. 15 Morceaux cultes (Jazz, Reggae, Soul, Bossa, Rap, Cinema, Ambient)
-- ----------------------------------------------------------------------------
INSERT INTO tracks (id, titre, artiste, album, annee, url_pochette, duree_secondes, genre_id, couleur_dominante, bpm, tonalite_camelot, source_type, source_url) VALUES
    (1,  'Blue in Green',                  'Miles Davis',               'Kind of Blue',                 1959, NULL, 327, 1, '#2D4D6E', 88,  '8A',  'deezer', NULL),
    (2,  'Natural Mystic',                 'Bob Marley & The Wailers',  'Exodus',                       1977, NULL, 208, 3, '#3D5A45', 76,  '4A',  'deezer', NULL),
    (3,  'Águas de Março',                 'Elis Regina & Tom Jobim',   'Elis & Tom',                   1974, NULL, 212, 2, '#9C4A2D', 108, '11B', 'deezer', NULL),
    (4,  'What''s Going On',               'Marvin Gaye',               'What''s Going On',             1971, NULL, 233, 4, '#5C4738', 101, '12B', 'deezer', NULL),
    (5,  'TORO',                           'Laylow',                    'Intense',                      2026, NULL, 151, 7, '#8F5B3C', 92,  '8A',  'youtube', NULL),
    (6,  'Peace Piece',                    'Bill Evans',                'Everybody Digs Bill Evans',    1958, NULL, 402, 1, '#263849', 72,  '8B',  'deezer', NULL),
    (7,  'Didn''t Cha Know',               'Erykah Badu',               'Mama''s Gun',                  2000, NULL, 238, 4, '#7D6A32', 84,  '5A',  'deezer', NULL),
    (8,  'Aruarian Dance',                 'Nujabes',                   'Samurai Champloo Music Record',2004, NULL, 250, 7, '#4A6B6E', 90,  '7A',  'youtube', NULL),
    (9,  'One Summer''s Day',              'Joe Hisaishi',              'Spirited Away OST',            2001, NULL, 190, 6, '#3B5E7A', 78,  '8B',  'deezer', NULL),
    (10, 'Redemption Song',                'Bob Marley & The Wailers',  'Uprising',                     1980, NULL, 227, 3, '#8C5E2A', 116, '9B',  'deezer', NULL),
    (11, 'Watermelon Man',                 'Herbie Hancock',            'Head Hunters',                 1973, NULL, 389, 1, '#A66324', 96,  '9A',  'deezer', NULL),
    (12, 'Feeling Good',                   'Nina Simone',               'I Put a Spell on You',         1965, NULL, 174, 1, '#4C334D', 82,  '6A',  'deezer', NULL),
    (13, 'Zombie',                         'Fela Kuti',                 'Zombie',                       1976, NULL, 746, 8, '#8E3B2E', 114, '10A', 'deezer', NULL),
    (14, 'Ex-Factor',                      'Ms. Lauryn Hill',           'The Miseducation of Lauryn Hill', 1998, NULL, 326, 4, '#6E4A35', 80,  '7A',  'deezer', NULL),
    (15, 'An Ending (Ascent)',             'Brian Eno',                 'Apollo: Atmospheres & Soundtracks', 1983, NULL, 264, 5, '#1D2C44', 66,  '10B', 'deezer', NULL);

-- ----------------------------------------------------------------------------
-- 4. Associations Morceaux <-> Moods
-- ----------------------------------------------------------------------------
INSERT INTO track_moods (track_id, mood_id) VALUES
    (1, 1), (1, 4), (1, 5),     -- Blue in Green : Paix, Méditatif, Nuit
    (2, 1), (2, 3),             -- Natural Mystic : Paix, Élévation
    (3, 2), (3, 1),             -- Águas de Março : Solaire, Paix
    (4, 3), (4, 1),             -- What's Going On : Élévation, Paix
    (5, 5), (5, 6),             -- TORO : Nuit, Énergie
    (6, 1), (6, 4),             -- Peace Piece : Paix, Méditatif
    (7, 5), (7, 1),             -- Didn't Cha Know : Nuit, Paix
    (8, 1), (8, 4), (8, 2),     -- Aruarian Dance : Paix, Méditatif, Solaire
    (9, 4), (9, 3),             -- One Summer's Day : Méditatif, Élévation
    (10, 3), (10, 1),           -- Redemption Song : Élévation, Paix
    (11, 6), (11, 2),           -- Watermelon Man : Énergie, Solaire
    (12, 3), (12, 5),           -- Feeling Good : Élévation, Nuit
    (13, 6), (13, 2),           -- Zombie : Énergie, Solaire
    (14, 5), (14, 4),           -- Ex-Factor : Nuit, Méditatif
    (15, 4), (15, 3), (15, 1);  -- An Ending (Ascent) : Méditatif, Élévation, Paix

-- ----------------------------------------------------------------------------
-- 5. Notations sur 10 (demi-points) & Journal d'introspection
-- ----------------------------------------------------------------------------
INSERT INTO ratings (track_id, score_sur_10, coup_de_coeur, journal_reflexion, date_ecoute) VALUES
    (1,  9.5, TRUE,  'Trompette feutrée et piano suspendu : l''essence même d''une fin de soirée au calme.', '2026-11-18 23:15:00'),
    (2,  9.5, TRUE,  'Basse profonde et message apaisant. L''ouverture parfaite pour poser l''atmosphère de ZION.', '2026-11-19 19:40:00'),
    (3,  9.0, TRUE,  'Dialogue vocal lumineux et léger, une bouffée de soleil immédiate.', '2026-11-20 11:20:00'),
    (4,  9.5, TRUE,  'Arrangement intemporel, voix chaleureuse et transition fluide entre les instruments.', '2026-11-21 18:05:00'),
    (5,  9.0, TRUE,  'Direction sonore cinématographique et dynamique marquée, fonctionne super bien de nuit.', '2026-11-22 22:50:00'),
    (6,  9.5, TRUE,  'Deux accords qui respirent pendant 6 minutes : méditation pure au piano.', '2026-11-23 00:10:00'),
    (7,  9.0, FALSE, 'Groove néo-soul lent signé J Dilla, grain chaud qui rappelle le vinyle.', '2026-11-24 21:30:00'),
    (8,  9.5, TRUE,  'Boucle de guitare hypnotique et batterie douce, idéal pour coder en sérénité.', '2026-11-25 15:45:00'),
    (9,  9.0, TRUE,  'Nostalgie douce et progression au piano d''une justesse rare.', '2026-11-26 20:15:00'),
    (10, 10.0, TRUE, 'Guitare acoustique et voix nue : force spirituelle maximale sans artifice.', '2026-11-27 17:30:00'),
    (11, 8.5, FALSE, 'Intro percussive mythique et groove jazz-funk imparable pour relancer l''énergie.', '2026-11-28 14:10:00'),
    (12, 9.0, FALSE, 'Montée dramatique et présence vocale immense, ambiance club feutré.', '2026-11-29 22:00:00'),
    (13, 8.5, FALSE, 'Cuivres hypnotiques et rythmique afrobeat implacable sur plus de 12 minutes.', '2026-11-30 16:20:00'),
    (14, 9.0, TRUE,  'Émotion brute et groove classique, une écriture qui traverse les décennies.', '2026-12-01 21:45:00'),
    (15, 9.0, FALSE, 'Nappe ambient lumineuse : donne l''impression de flotter hors du temps.', '2026-12-02 23:40:00');
