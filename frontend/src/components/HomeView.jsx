import React from 'react';
import { motion } from 'framer-motion';
import { Disc3, Play, Radio, Search, Sparkles } from 'lucide-react';
import { LIVE_FLAC_STATIONS } from '../services/enrichment';
import { AlbumArtwork } from './AlbumArtwork';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 18) return 'Good Afternoon';
  return 'Good Evening';
}

export function HomeView({
  tracks,
  genres,
  moods,
  activeGenre,
  activeMood,
  searchQuery,
  apiOnline,
  onSearchChange,
  onSelectGenre,
  onSelectMood,
  onStartAutoMix,
  onPlayTrack,
}) {
  const topRecommendations = tracks.slice(0, 6);
  const favorites = tracks.filter((t) => t.coup_de_coeur || (t.note_moyenne || 0) >= 9.0).slice(0, 8);
  const showcaseCards = favorites.length > 0 ? favorites : tracks.slice(0, 8);

  return (
    <motion.div
      key="home-screen"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="min-h-screen w-full bg-black text-white px-4 sm:px-10 lg:px-14 pt-6 sm:pt-7 pb-44 md:pb-32"
    >
      {/* Top Bar: Full-width SpatialFlow Pill Search + Live API Badge */}
      <header className="w-full flex flex-wrap items-center justify-between gap-4 mb-9">
        <div className="flex-1 min-w-[260px] max-w-xl flex items-center gap-3 px-5 py-3 rounded-full bg-[#161412] border border-white/5 focus-within:border-white/20 transition">
          <Search className="w-4 h-4 text-white/50 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher un morceau, un artiste, un album…"
            className="w-full bg-transparent text-sm text-white placeholder:text-white/45 outline-none"
          />
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`text-xs font-semibold px-3.5 py-1.5 rounded-full border ${
              apiOnline
                ? 'bg-emerald-500/15 border-emerald-400/25 text-emerald-300'
                : 'bg-white/5 border-white/10 text-white/65'
            }`}
          >
            {apiOnline ? 'API PHP 8 · Connectée' : 'Mode Aperçu · 15 morceaux'}
          </span>
          <div className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-extrabold tracking-tight bg-gradient-to-br from-[#FF8547] to-[#6A4E3B] shadow-md">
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

      {/* Filter Pills: Horizontal swipe on mobile, wrap on desktop */}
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

      {/* Section 1: Café Jazz Live · FLAC (1-click Audiophile Live Discovery) */}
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

      {/* Section 2: Recommandés pour ta session (SpatialFlow Mix de titres) */}
      <section className="mb-12">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="zion-title text-2xl text-white">Recommandés pour ta session</h2>
          <button
            type="button"
            onClick={onStartAutoMix}
            className="px-4 py-2 rounded-full text-xs font-bold border border-white/20 hover:bg-white/15 flex items-center gap-2 transition"
          >
            <Disc3 className="w-3.5 h-3.5" />
            Play Auto-Mix
          </button>
        </div>

        {topRecommendations.length === 0 ? (
          <div className="p-8 rounded-[22px] bg-[#141210] text-sm text-white/55 text-center">
            Aucun morceau ne correspond à ces filtres pour l&apos;instant.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {topRecommendations.map((track) => (
              <button
                key={track.id}
                type="button"
                onClick={() => onPlayTrack(track, true)}
                className="group p-3.5 rounded-[20px] bg-[#141210] hover:bg-[#1E1B18] flex items-center gap-3.5 text-left transition"
              >
                <AlbumArtwork track={track} size="sm" className="w-14 h-14 rounded-2xl shrink-0 shadow-md" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-white truncate">{track.titre}</div>
                  <div className="text-xs text-white/60 truncate mt-0.5">
                    {track.artiste} ·{' '}
                    <span className="font-mono text-[#FF8547] font-bold">
                      {track.note_moyenne != null ? `★ ${Number(track.note_moyenne).toFixed(1)}` : '—'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[11px] font-mono text-white/45">
                    {track.bpm && <span>{track.bpm} BPM</span>}
                    {track.tonalite_camelot && <span>· {track.tonalite_camelot}</span>}
                  </div>
                </div>
                <span className="w-9 h-9 rounded-full bg-white/5 group-hover:bg-white/20 flex items-center justify-center transition">
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Réécouter — Sanctuaire (Large Square Album Art Grid) */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="zion-title text-2xl text-white">Réécouter · Sanctuaire</h2>
          <span className="text-xs font-mono text-white/45">{showcaseCards.length} sélections</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
          {showcaseCards.map((track) => (
            <button
              key={`card-${track.id}`}
              type="button"
              onClick={() => onPlayTrack(track, true)}
              className="group text-left space-y-2.5 focus:outline-none"
            >
              <div className="aspect-square rounded-[24px] overflow-hidden shadow-xl transition duration-300 group-hover:scale-[1.025]">
                <AlbumArtwork track={track} size="card" className="w-full h-full" />
              </div>
              <div className="px-0.5">
                <div className="text-sm font-bold text-white truncate">{track.titre}</div>
                <div className="text-xs text-white/55 truncate mt-0.5">
                  {track.artiste} {track.annee ? `· ${track.annee}` : ''}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </motion.div>
  );
}
