import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { Disc3, FolderUp, Globe2, Loader2, Play, Radio, Search, Sparkles, User, X } from 'lucide-react';
import { LIVE_FLAC_STATIONS } from '../services/enrichment';
import { formatDuration } from '../utils/theme';
import { AlbumArtwork } from './AlbumArtwork';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 18) return 'Good Afternoon';
  return 'Good Evening';
}

export function HomeView({
  sanctuaryTracks,
  worldTracks,
  worldArtists = [],
  worldAlbums = [],
  isWorldLoading,
  genres,
  moods,
  activeGenre,
  activeMood,
  searchQuery,
  onSearchChange,
  onSelectGenre,
  onSelectMood,
  onStartAutoMix,
  onPlayTrack,
  onImportLocalFiles,
  onOpenArtist,
  onOpenAlbum,
}) {
  const fileInputRef = useRef(null);
  const trimmedQuery = (searchQuery || '').trim();
  const isSearching = trimmedQuery.length > 0;

  const activeGenreObj = genres.find((g) => g.slug === activeGenre);
  const discoveryTitle = activeGenreObj
    ? `Catalogue mondial · ${activeGenreObj.nom}`
    : 'Tendances & Découvertes mondiales';

  const worldShowcase = worldTracks.slice(0, isSearching ? 24 : 12);
  const favorites = sanctuaryTracks.filter((t) => t.coup_de_coeur || (t.note_moyenne || 0) >= 8.5);
  const sanctuaryCards = isSearching
    ? sanctuaryTracks
    : (favorites.length > 0 ? favorites : sanctuaryTracks).slice(0, 10);

  return (
    <motion.div
      key="home-screen"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="min-h-screen w-full bg-black text-white px-4 sm:px-10 lg:px-14 2xl:px-20 pt-6 sm:pt-7 pb-44 md:pb-32"
    >
      <div className="max-w-[2000px] mx-auto">
      {/* Top Bar épurée : barre de recherche mondiale SpatialFlow + avatar EZ */}
      <header className="w-full flex items-center justify-between gap-4 mb-9">
        <div className="flex-1 min-w-[240px] max-w-xl flex items-center gap-3 px-5 py-3 rounded-full bg-[#161412] border border-white/5 focus-within:border-white/20 transition">
          {isWorldLoading ? (
            <Loader2 className="w-4 h-4 text-[#FF8547] shrink-0 animate-spin" />
          ) : (
            <Search className="w-4 h-4 text-white/50 shrink-0" />
          )}
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher n'importe quel titre, artiste ou album…"
            aria-label="Rechercher dans le catalogue mondial"
            className="w-full bg-transparent text-sm text-white placeholder:text-white/45 outline-none"
          />
          {isSearching && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Effacer la recherche"
              className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/75 transition shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-extrabold tracking-tight bg-gradient-to-br from-[#FF8547] to-[#6A4E3B] shadow-md select-none">
            EZ
          </div>
        </div>
      </header>

      {/* Greeting */}
      <section className="mb-8">
        <p className="text-xs font-semibold text-white/50 tracking-wide flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#D8A45B]" />
          {getGreeting()}
        </p>
        <h1 className="zion-title text-4xl sm:text-5xl text-white mt-1">ezeki</h1>
      </section>

      {/* Filter Pills */}
      <section className="space-y-2.5 mb-9">
        <div className="flex items-center gap-2 overflow-x-auto sm:flex-wrap no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => onSelectGenre(null)}
            className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-bold transition ${
              !activeGenre ? 'bg-white text-black' : 'bg-[#161412] text-white/75 hover:bg-white/15'
            }`}
          >
            Tous les genres
          </button>
          {genres.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onSelectGenre(activeGenre === g.slug ? null : g.slug)}
              className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                activeGenre === g.slug ? 'bg-white text-black' : 'bg-[#161412] text-white/75 hover:bg-white/15'
              }`}
            >
              {g.nom}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto sm:flex-wrap no-scrollbar pb-1">
          {moods.map((m) => {
            const active = activeMood === m.slug;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMood(active ? null : m.slug)}
                className="shrink-0 px-3.5 py-1 rounded-full text-xs font-semibold transition border"
                style={{
                  background: active ? `${m.couleur_hex}33` : 'transparent',
                  borderColor: active ? m.couleur_hex : 'rgba(255,255,255,0.12)',
                  color: active ? '#ffffff' : 'rgba(255,255,255,0.65)',
                }}
              >
                {m.libelle}
              </button>
            );
          })}
        </div>
      </section>

      {/* Mode Recherche mondiale active */}
      {isSearching ? (
        <section className="mb-12 space-y-10">
          {worldArtists.length > 0 && (
            <div>
              <h2 className="zion-title text-xl text-white mb-4">Artistes</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                {worldArtists.map((artist) => (
                  <button
                    key={`artist-${artist.id}`}
                    type="button"
                    onClick={() => onOpenArtist?.(artist)}
                    className="group p-4 rounded-[22px] bg-[#141210] hover:bg-[#1E1B18] border border-white/[0.04] flex flex-col items-center text-center gap-3 transition"
                  >
                    <div className="w-20 h-20 rounded-full overflow-hidden bg-[#1D1A17] shadow-lg shrink-0">
                      {artist.picture ? (
                        <img src={artist.picture} alt={artist.name} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/30">
                          <User className="w-7 h-7" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 w-full">
                      <div className="text-sm font-bold text-white truncate">{artist.name}</div>
                      <div className="text-[11px] text-white/50 mt-0.5">Artiste</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {worldAlbums.length > 0 && (
            <div>
              <h2 className="zion-title text-xl text-white mb-4">Albums</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8 gap-4">
                {worldAlbums.map((alb) => (
                  <button
                    key={`alb-${alb.id}`}
                    type="button"
                    onClick={() => onOpenAlbum?.(alb)}
                    className="group text-left space-y-2 focus:outline-none"
                  >
                    <div className="aspect-square rounded-[20px] overflow-hidden bg-[#161412] shadow-lg border border-white/[0.04] transition duration-300 group-hover:scale-[1.03]">
                      {alb.cover ? (
                        <img src={alb.cover} alt={alb.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/25">
                          <Disc3 className="w-8 h-8" />
                        </div>
                      )}
                    </div>
                    <div className="px-0.5">
                      <div className="text-xs font-bold text-white truncate">{alb.title}</div>
                      <div className="text-[11px] text-white/55 truncate">{alb.artist_name}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="zion-title text-2xl text-white flex items-center gap-2.5">
                <Globe2 className="w-5 h-5 text-[#FF8547]" />
                <span>Catalogue mondial · « {trimmedQuery} »</span>
              </h2>
              <span className="text-xs font-mono text-white/50">
                {isWorldLoading ? 'Recherche en direct…' : `${worldShowcase.length} titres`}
              </span>
            </div>

            {isWorldLoading && worldShowcase.length === 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3.5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={`sk-search-${idx}`}
                    className="h-[82px] rounded-[20px] bg-[#141210] animate-pulse border border-white/[0.03]"
                  />
                ))}
              </div>
            ) : worldShowcase.length === 0 ? (
              <div className="p-8 rounded-[22px] bg-[#141210] text-sm text-white/55 text-center">
                Aucun morceau trouvé dans le catalogue mondial pour « {trimmedQuery} ».
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3.5">
                {worldShowcase.map((track) => (
                  <div
                    key={track.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onPlayTrack(track, true, worldShowcase)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onPlayTrack(track, true, worldShowcase);
                      }
                    }}
                    className="group p-3.5 rounded-[20px] bg-[#141210] hover:bg-[#1E1B18] flex items-center gap-3.5 text-left transition border border-white/[0.03] cursor-pointer"
                  >
                    <AlbumArtwork track={track} size="sm" className="w-14 h-14 rounded-2xl shrink-0 shadow-md" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-white truncate">{track.titre}</div>
                      <div className="text-xs text-white/60 truncate mt-0.5 flex items-center gap-1 min-w-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenArtist?.({ id: track.deezer_artist_id, name: track.artiste });
                          }}
                          className="hover:text-white hover:underline underline-offset-2 truncate max-w-[55%]"
                        >
                          {track.artiste}
                        </button>
                        {track.album && (
                          <>
                            <span className="shrink-0">·</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenAlbum?.({
                                  id: track.deezer_album_id,
                                  title: track.album,
                                  artist: track.artiste,
                                  artist_id: track.deezer_artist_id,
                                  cover: track.url_pochette,
                                });
                              }}
                              className="hover:text-white hover:underline underline-offset-2 truncate"
                            >
                              {track.album}
                            </button>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px] font-mono text-white/45">
                        <span>{formatDuration(track.duree_secondes)}</span>
                        {track.note_moyenne != null && (
                          <span className="text-[#FF8547] font-bold">
                            · ★ {Number(track.note_moyenne).toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="w-9 h-9 rounded-full bg-white/5 group-hover:bg-white/20 flex items-center justify-center transition shrink-0">
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* Section 1: Café Jazz Live · FLAC */}
          <section id="section-live" className="mb-11">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="zion-title text-2xl text-white flex items-center gap-2.5">
                <span>Café Jazz Live</span>
                <span className="text-[11px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/20">
                  FLAC Lossless
                </span>
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {LIVE_FLAC_STATIONS.map((station) => (
                <button
                  key={station.id}
                  type="button"
                  onClick={() => onPlayTrack(station, true)}
                  className="group p-4 rounded-[22px] bg-[#141210] hover:bg-[#1E1B18] flex items-center gap-4 text-left transition border border-white/[0.04]"
                >
                  <AlbumArtwork track={station} size="sm" className="w-14 h-14 rounded-2xl shrink-0 shadow-md" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-white truncate">{station.titre}</div>
                    <div className="text-xs text-white/55 truncate mt-0.5">{station.album}</div>
                    <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                      <Radio className="w-3 h-3" /> En direct · Gratuit
                    </div>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-white/5 group-hover:bg-white/20 flex items-center justify-center transition shrink-0">
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Section 2: Tendances & Découvertes mondiales (Catalogue Deezer en direct) */}
          <section className="mb-12">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="zion-title text-2xl text-white flex items-center gap-2.5">
                <span>{discoveryTitle}</span>
              </h2>
              <button
                type="button"
                onClick={onStartAutoMix}
                className="px-4 py-2 rounded-full text-xs font-bold border border-white/20 hover:bg-white/15 flex items-center gap-2 transition shrink-0"
              >
                <Disc3 className="w-3.5 h-3.5" />
                Play Auto-Mix
              </button>
            </div>

            {isWorldLoading && worldShowcase.length === 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3.5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={`sk-world-${idx}`}
                    className="h-[82px] rounded-[20px] bg-[#141210] animate-pulse border border-white/[0.03]"
                  />
                ))}
              </div>
            ) : worldShowcase.length === 0 ? (
              <div className="p-8 rounded-[22px] bg-[#141210] text-sm text-white/55 text-center">
                Chargement du catalogue mondial indisponible sur ce réseau.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3.5">
                {worldShowcase.map((track) => (
                  <div
                    key={track.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onPlayTrack(track, true, worldShowcase)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onPlayTrack(track, true, worldShowcase);
                      }
                    }}
                    className="group p-3.5 rounded-[20px] bg-[#141210] hover:bg-[#1E1B18] flex items-center gap-3.5 text-left transition border border-white/[0.03] cursor-pointer"
                  >
                    <AlbumArtwork track={track} size="sm" className="w-14 h-14 rounded-2xl shrink-0 shadow-md" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-white truncate">{track.titre}</div>
                      <div className="text-xs text-white/60 truncate mt-0.5 flex items-center gap-1 min-w-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenArtist?.({ id: track.deezer_artist_id, name: track.artiste });
                          }}
                          className="hover:text-white hover:underline underline-offset-2 truncate max-w-[55%]"
                        >
                          {track.artiste}
                        </button>
                        {track.album && (
                          <>
                            <span className="shrink-0">·</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenAlbum?.({
                                  id: track.deezer_album_id,
                                  title: track.album,
                                  artist: track.artiste,
                                  artist_id: track.deezer_artist_id,
                                  cover: track.url_pochette,
                                });
                              }}
                              className="hover:text-white hover:underline underline-offset-2 truncate"
                            >
                              {track.album}
                            </button>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px] font-mono text-white/45">
                        <span>{formatDuration(track.duree_secondes)}</span>
                        {track.bpm && <span>· {track.bpm} BPM</span>}
                        {track.note_moyenne != null && (
                          <span className="text-[#FF8547] font-bold">
                            · ★ {Number(track.note_moyenne).toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="w-9 h-9 rounded-full bg-white/5 group-hover:bg-white/20 flex items-center justify-center transition shrink-0">
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Section 3: Réécouter · Sanctuaire (Sélections notées, coups de cœur & fichiers Lossless locaux) */}
      {(sanctuaryCards.length > 0 || onImportLocalFiles) && (
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="zion-title text-2xl text-white">
              {isSearching ? 'Dans ton Sanctuaire' : 'Réécouter · Sanctuaire'}
            </h2>
            <div className="flex items-center gap-3">
              {onImportLocalFiles && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".flac,.wav,.alac,.m4a,.mp3,.ogg,.aac,audio/*"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        onImportLocalFiles(e.target.files);
                        e.target.value = '';
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#161412] hover:bg-white/15 border border-white/15 flex items-center gap-1.5 transition"
                  >
                    <FolderUp className="w-3.5 h-3.5 text-[#FF8547]" />
                    Importer FLAC / WAV
                  </button>
                </>
              )}
              <span className="text-xs font-mono text-white/45">{sanctuaryCards.length} sélections</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-5">
            {sanctuaryCards.map((track) => (
              <button
                key={`card-${track.id}`}
                type="button"
                onClick={() => onPlayTrack(track, true, sanctuaryCards)}
                className="group text-left space-y-2.5 focus:outline-none"
              >
                <div className="aspect-square rounded-[24px] overflow-hidden shadow-xl transition duration-300 group-hover:scale-[1.025]">
                  <AlbumArtwork track={track} size="card" className="w-full h-full" />
                </div>
                <div className="px-0.5">
                  <div className="text-sm font-bold text-white truncate">{track.titre}</div>
                  <div className="text-xs text-white/55 truncate mt-0.5">
                    {track.is_local_file
                      ? `${track.local_format || 'FLAC'} · Local`
                      : track.artiste}
                    {!track.is_local_file && track.note_moyenne != null
                      ? ` · ★ ${Number(track.note_moyenne).toFixed(1)}`
                      : !track.is_local_file && track.annee
                        ? ` · ${track.annee}`
                        : ''}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
      </div>
    </motion.div>
  );
}
