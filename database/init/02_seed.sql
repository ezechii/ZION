-- ============================================================================
-- ZION : Jeu d'essai initial (genres, moods et 15 morceaux) - Ticket ZION-2
-- ============================================================================

SET NAMES utf8mb4;

-- 1. Genres musicaux
INSERT INTO genres (id, nom, slug) VALUES
    (1, 'Jazz', 'jazz'),
    (2, 'Samba / Bossa', 'samba-bossa'),
    (3, 'Roots Reggae', 'roots-reggae'),
    (4, 'Soul / Neo-Soul', 'soul-neo-soul'),
    (5, 'Ambient', 'ambient'),
    (6, 'Cinema Score', 'cinema-score'),
    (7, 'Hip-Hop / Rap', 'hip-hop-rap'),
    (8, 'Afrobeat', 'afrobeat');

-- 2. Ambiances (moods)
INSERT INTO moods (id, libelle, slug, couleur_hex) VALUES
    (1, 'Paix', 'paix', '#7FA686'),
    (2, 'Solaire', 'solaire', '#E8B948'),
    (3, 'Élévation', 'elevation', '#A78BFA'),
    (4, 'Méditatif', 'meditatif', '#60A5FA'),
    (5, 'Nuit', 'nuit', '#3A6B9C'),
    (6, 'Énergie', 'energie', '#FF8547');

-- 3. 15 morceaux de départ
INSERT INTO tracks (id, titre, artiste, album, annee, url_pochette, duree_secondes, genre_id, couleur_dominante, bpm, tonalite_camelot, source_type, source_url) VALUES
    (1,  'Blue in Green',                  'Miles Davis',               'Kind of Blue',                 1959, NULL, 327, 1, '#2D4D6E', 88,  '8A',  'deezer', NULL),
    (2,  'Natural Mystic',                 'Bob Marley & The Wailers',  'Exodus',                       1977, NULL, 208, 3, '#3D5A45', 76,  '4A',  'deezer', NULL),
    (3,  'Águas de Março',                 'Elis Regina & Tom Jobim',   'Elis & Tom',                   1974, NULL, 212, 2, '#9C4A2D', 108, '11B', 'deezer', NULL),
    (4,  'What''s Going On',               'Marvin Gaye',               'What''s Going On',             1971, NULL, 233, 4, '#2E4E4A', 101, '12B', 'deezer', NULL),
    (5,  'TORO',                           'Laylow',                    'Intense',                      2026, 'https://cdn-images.dzcdn.net/images/cover/308e016ff8f9312659433341ed9340d2/1000x1000-000000-80-0-0.jpg', 151, 7, '#8F5B3C', 92,  '8A',  'deezer', NULL),
    (6,  'Peace Piece',                    'Bill Evans',                'Everybody Digs Bill Evans',    1958, NULL, 402, 1, '#263849', 72,  '8B',  'deezer', NULL),
    (7,  'Didn''t Cha Know',               'Erykah Badu',               'Mama''s Gun',                  2000, NULL, 238, 4, '#7D6A32', 84,  '5A',  'deezer', NULL),
    (8,  'Aruarian Dance',                 'Nujabes',                   'Samurai Champloo Music Record',2004, NULL, 250, 7, '#4A6B6E', 90,  '7A',  'deezer', NULL),
    (9,  'One Summer''s Day',              'Joe Hisaishi',              'Spirited Away OST',            2001, NULL, 190, 6, '#3B5E7A', 78,  '8B',  'deezer', NULL),
    (10, 'Redemption Song',                'Bob Marley & The Wailers',  'Uprising',                     1980, NULL, 227, 3, '#8C5E2A', 116, '9B',  'deezer', NULL),
    (11, 'Watermelon Man',                 'Herbie Hancock',            'Head Hunters',                 1973, NULL, 389, 1, '#A66324', 96,  '9A',  'deezer', NULL),
    (12, 'Feeling Good',                   'Nina Simone',               'I Put a Spell on You',         1965, NULL, 174, 1, '#4C334D', 82,  '6A',  'deezer', NULL),
    (13, 'Zombie',                         'Fela Kuti',                 'Zombie',                       1976, NULL, 746, 8, '#8E3B2E', 114, '10A', 'deezer', NULL),
    (14, 'Ex-Factor',                      'Ms. Lauryn Hill',           'The Miseducation of Lauryn Hill', 1998, NULL, 326, 4, '#6E4A35', 80,  '7A',  'deezer', NULL),
    (15, 'An Ending (Ascent)',             'Brian Eno',                 'Apollo: Atmospheres & Soundtracks', 1983, NULL, 264, 5, '#1D2C44', 66,  '10B', 'deezer', NULL);

-- 4. Associations morceaux <-> moods
INSERT INTO track_moods (track_id, mood_id) VALUES
    (1, 1), (1, 4), (1, 5),
    (2, 1), (2, 3),
    (3, 2), (3, 1),
    (4, 3), (4, 1),
    (5, 5), (5, 6),
    (6, 1), (6, 4),
    (7, 5), (7, 1),
    (8, 1), (8, 4), (8, 2),
    (9, 4), (9, 3),
    (10, 3), (10, 1),
    (11, 6), (11, 2),
    (12, 3), (12, 5),
    (13, 6), (13, 2),
    (14, 5), (14, 4),
    (15, 4), (15, 3), (15, 1);

-- 5. Notations sur 10 (pas de 0.5) et notes d'écoute
INSERT INTO ratings (track_id, score_sur_10, coup_de_coeur, journal_reflexion, date_ecoute) VALUES
    (1,  9.5, TRUE,  'Trompette sourde et piano très lent, super morceau pour se poser tard le soir.', '2026-11-18 23:15:00'),
    (2,  9.5, TRUE,  'Grosse ligne de basse dès l''intro, rythme posé qui met tout de suite dans le bain.', '2026-11-19 19:40:00'),
    (3,  9.0, TRUE,  'Duo vocal léger et rapide, très agréable à écouter le matin.', '2026-11-20 11:20:00'),
    (4,  9.5, TRUE,  'Brouhaha de fond au début puis cordes et saxophone très chaleureux, impossible de s''en lasser.', '2026-11-21 18:05:00'),
    (5,  9.0, TRUE,  'Prod sombre et tendue qui passe très bien au casque la nuit.', '2026-11-22 22:50:00'),
    (6,  9.5, TRUE,  'Deux accords tenus pendant six minutes au piano solo, très calme.', '2026-11-23 00:10:00'),
    (7,  9.0, FALSE, 'Beat lent de J Dilla avec un grain chaud, très proche d''une écoute vinyle.', '2026-11-24 21:30:00'),
    (8,  9.5, TRUE,  'Boucle de guitare douce et batterie simple, pratique en fond pour travailler.', '2026-11-25 15:45:00'),
    (9,  9.0, TRUE,  'Mélodie au piano sobre et mélancolique qui reste vite en tête.', '2026-11-26 20:15:00'),
    (10, 10.0, TRUE, 'Juste une guitare acoustique et la voix, rien à ajouter.', '2026-11-27 17:30:00'),
    (11, 8.5, FALSE, 'Intro percussive reconnaissable entre mille, bon groove jazz-funk pour remonter le rythme.', '2026-11-28 14:10:00'),
    (12, 9.0, FALSE, 'Début a cappella puis entrée des cuivres qui change toute la pièce.', '2026-11-29 22:00:00'),
    (13, 8.5, FALSE, 'Douze minutes de cuivres et de percussions afrobeat sans temps mort.', '2026-11-30 16:20:00'),
    (14, 9.0, TRUE,  'Voix directe et rythmique hip-hop/soul très efficace.', '2026-12-01 21:45:00'),
    (15, 9.0, FALSE, 'Nappe ambient lente et discrète, idéale en fin de soirée.', '2026-12-02 23:40:00');
