import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Disc3, Play, User } from 'lucide-react';
import { AlbumArtwork } from './AlbumArtwork';
import { fetchDeezerArtistPage } from '../services/enrichment';
import { formatDuration } from '../utils/theme';

function formatFans(count) {
  const num = Number(count) || 0;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace('.0', '')} M d'auditeurs`;
  if (num >= 1_000) return `${Math.round(num / 1_000)} k auditeurs`;
  return num > 0 ? `${num} auditeurs` : null;
}

export function ArtistView({
  artistRef,
  currentTrackId,
  onBack,
  onPlayTrack,
  onStartAutoMix,
  onOpenAlbum,
}) {
  const [state, setState] = useState({ loading: true, artist: null, topTracks: [], albums: [] });

  useEffect(() => {
    if (!artistRef) return;
    let cancelled = false;
    setState({ loading: true, artist: null, topTracks: [], albums: [] });

    fetchDeezerArtistPage(artistRef)
      .then((res) => {
        if (!cancelled) {
          setState({
            loading: false,
            artist: res.artist,
            topTracks: res.topTracks || [],
            albums: res.albums || [],
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({ loading: false, artist: null, topTracks: [], albums: [] });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [artistRef?.id, artistRef?.name]);

  const artist = state.artist;
  const topTracks = state.topTracks;
  const albums = state.albums;
  const displayName = artist?.name || artistRef?.name || 'Artiste';
  const displayPicture = artist?.picture || artistRef?.picture || null;
  const fansLabel = formatFans(artist?.nb_fan);

  return (
    <motion.div
      key="artist-screen"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.24 }}
      className="relative min-h-screen w-full bg-black text-white overflow-x-hidden"
    >
      {displayPicture && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 h-[440px] opacity-25 blur-[110px] scale-110"
          style={{
            backgroundImage: `url("${displayPicture}")`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
      )}

      <div className="relative z-10 max-w-[1720px] mx-auto px-4 sm:px-10 lg:px-14 2xl:px-20 pt-6 sm:pt-8 pb-44 md:pb-32">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 text-xs font-semibold text-white transition mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          Retour
        </button>

        {/* Artist Hero */}
        <div className="flex flex-col sm:flex-row items-center sm:items-end gap-7 xl:gap-10 mb-12">
          <div className="w-36 h-36 sm:w-44 sm:h-44 xl:w-52 xl:h-52 rounded-full overflow-hidden shadow-2xl bg-[#161412] shrink-0 border border-white/10">
            {displayPicture ? (
              <img src={displayPicture} alt={displayName} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white/30">
                <User className="w-16 h-16" />
              </div>
            )}
          </div>

          <div className="text-center sm:text-left min-w-0 flex-1">
            <span className="inline-block px-3 py-1 rounded-full bg-white/10 text-[11px] font-bold uppercase tracking-widest text-white/80 mb-3">
              Artiste
            </span>
            <h1 className="zion-title text-4xl sm:text-5xl xl:text-6xl text-white leading-tight truncate">
              {displayName}
            </h1>

            <div className="mt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-sm text-white/65">
              {fansLabel && <span>{fansLabel}</span>}
              {albums.length > 0 && <span>· {albums.length} sorties</span>}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center sm:justify-start gap-3">
              <button
                type="button"
                disabled={topTracks.length === 0}
                onClick={() => topTracks[0] && onPlayTrack(topTracks[0], true, topTracks)}
                className="px-6 py-3 rounded-full bg-[#FF8547] hover:bg-[#ff945e] text-white text-sm font-bold flex items-center gap-2 shadow-lg transition disabled:opacity-45"
              >
                <Play className="w-4 h-4 fill-current" />
                Écouter les top titres
              </button>

              {onStartAutoMix && (
                <button
                  type="button"
                  disabled={topTracks.length === 0}
                  onClick={() => topTracks[0] && onStartAutoMix(topTracks[0])}
                  className="px-5 py-3 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 text-white text-sm font-semibold flex items-center gap-2 transition disabled:opacity-45"
                >
                  <Disc3 className="w-4 h-4" />
                  Auto-Mix Artiste
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Popular Tracks */}
        <section className="mb-12">
          <h2 className="zion-title text-2xl text-white mb-4">Titres populaires</h2>
          {state.loading ? (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={`sk-top-${idx}`}
                  className="h-16 rounded-2xl bg-[#141210] animate-pulse border border-white/[0.03]"
                />
              ))}
            </div>
          ) : topTracks.length === 0 ? (
            <div className="p-6 rounded-[20px] bg-[#141210] text-sm text-white/55">
              Aucun titre populaire trouvé pour cet artiste.
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
              {topTracks.slice(0, 12).map((item, idx) => {
                const active = item.id === currentTrackId;
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onPlayTrack(item, true, topTracks)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onPlayTrack(item, true, topTracks);
                      }
                    }}
                    className={`group p-3 rounded-[18px] flex items-center gap-3.5 text-left transition cursor-pointer border ${
                      active
                        ? 'bg-white/12 border-white/15'
                        : 'bg-[#141210] hover:bg-[#1E1B18] border-white/[0.03]'
                    }`}
                  >
                    <span
                      className={`w-6 text-xs font-mono text-center shrink-0 ${
                        active ? 'text-[#FF8547] font-bold' : 'text-white/45'
                      }`}
                    >
                      {idx + 1}
                    </span>

                    <AlbumArtwork track={item} size="sm" className="w-12 h-12 rounded-xl shrink-0" />

                    <div className="min-w-0 flex-1">
                      <div className={`text-sm font-bold truncate ${active ? 'text-[#FF8547]' : 'text-white'}`}>
                        {item.titre}
                      </div>
                      {item.album && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenAlbum({
                              id: item.deezer_album_id || null,
                              title: item.album,
                              artist: displayName,
                              artist_id: artist?.id || null,
                              cover: item.url_pochette,
                            });
                          }}
                          className="text-xs text-white/55 hover:text-white hover:underline underline-offset-2 truncate mt-0.5 block max-w-full text-left"
                        >
                          {item.album}
                        </button>
                      )}
                    </div>

                    <span className="text-xs font-mono text-white/45 shrink-0">
                      {formatDuration(item.duree_secondes)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Discography */}
        {(state.loading || albums.length > 0) && (
          <section>
            <h2 className="zion-title text-2xl text-white mb-4">Discographie</h2>
            {state.loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={`sk-alb-${idx}`}
                    className="aspect-square rounded-[22px] bg-[#141210] animate-pulse border border-white/[0.03]"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-5">
                {albums.map((alb) => (
                  <button
                    key={alb.id}
                    type="button"
                    onClick={() => onOpenAlbum(alb)}
                    className="group text-left space-y-2.5 focus:outline-none"
                  >
                    <div className="aspect-square rounded-[22px] overflow-hidden bg-[#161412] shadow-xl border border-white/[0.05] transition duration-300 group-hover:scale-[1.025]">
                      {alb.cover ? (
                        <img src={alb.cover} alt={alb.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/25">
                          <Disc3 className="w-10 h-10" />
                        </div>
                      )}
                    </div>
                    <div className="px-0.5">
                      <div className="text-sm font-bold text-white truncate">{alb.title}</div>
                      <div className="text-xs text-white/55 truncate mt-0.5">
                        {alb.annee ? `${alb.annee} · ` : ''}
                        {alb.record_type === 'ep' ? 'EP' : alb.record_type === 'single' ? 'Single' : 'Album'}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </motion.div>
  );
}
