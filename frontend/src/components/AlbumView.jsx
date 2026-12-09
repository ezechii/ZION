import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Disc3, Play, Shuffle } from 'lucide-react';
import { AlbumArtwork } from './AlbumArtwork';
import { fetchDeezerAlbumPage } from '../services/enrichment';
import { formatDuration } from '../utils/theme';

export function AlbumView({
  albumRef,
  currentTrackId,
  onBack,
  onPlayTrack,
  onOpenArtist,
}) {
  const [state, setState] = useState({ loading: true, album: null, tracks: [] });

  useEffect(() => {
    if (!albumRef) return;
    let cancelled = false;
    setState({ loading: true, album: null, tracks: [] });

    fetchDeezerAlbumPage(albumRef)
      .then((res) => {
        if (!cancelled) {
          setState({ loading: false, album: res.album, tracks: res.tracks || [] });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({ loading: false, album: null, tracks: [] });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [albumRef?.id, albumRef?.title, albumRef?.artist]);

  const album = state.album;
  const tracks = state.tracks;
  const displayTitle = album?.title || albumRef?.title || 'Album';
  const displayArtist = album?.artist_name || albumRef?.artist || albumRef?.artist_name || 'Artiste';
  const displayArtistId = album?.artist_id || albumRef?.artist_id || null;
  const displayCover = album?.cover || albumRef?.cover || null;

  const totalSeconds = useMemo(
    () => tracks.reduce((sum, item) => sum + (Number(item?.duree_secondes) || 0), 0),
    [tracks]
  );

  const handlePlayShuffled = () => {
    if (tracks.length === 0) return;
    const shuffled = [...tracks].sort(() => Math.random() - 0.5);
    onPlayTrack(shuffled[0], true, shuffled);
  };

  return (
    <motion.div
      key="album-screen"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.24 }}
      className="relative min-h-screen w-full bg-black text-white overflow-x-hidden"
    >
      {displayCover && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 h-[440px] opacity-30 blur-[110px] scale-110"
          style={{
            backgroundImage: `url("${displayCover}")`,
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

        {/* Album Hero */}
        <div className="flex flex-col md:flex-row items-center md:items-end gap-7 xl:gap-10 mb-10">
          <div className="w-48 h-48 sm:w-56 sm:h-56 xl:w-64 xl:h-64 rounded-[26px] overflow-hidden shadow-2xl bg-[#161412] shrink-0 border border-white/10">
            {displayCover ? (
              <img src={displayCover} alt={displayTitle} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white/30">
                <Disc3 className="w-16 h-16" />
              </div>
            )}
          </div>

          <div className="text-center md:text-left min-w-0 flex-1">
            <span className="inline-block px-3 py-1 rounded-full bg-white/10 text-[11px] font-bold uppercase tracking-widest text-white/80 mb-3">
              {album?.record_type === 'ep' ? 'EP' : album?.record_type === 'single' ? 'Single' : 'Album'}
            </span>
            <h1 className="zion-title text-3xl sm:text-4xl xl:text-5xl text-white leading-tight break-words">
              {displayTitle}
            </h1>

            <div className="mt-2.5 flex flex-wrap items-center justify-center md:justify-start gap-x-2.5 gap-y-1 text-sm sm:text-base text-white/75">
              <button
                type="button"
                onClick={() => onOpenArtist({ id: displayArtistId, name: displayArtist })}
                className="font-bold text-white hover:text-[#FF8547] hover:underline underline-offset-4 transition"
              >
                {displayArtist}
              </button>
              {album?.annee && <span>· {album.annee}</span>}
              {tracks.length > 0 && <span>· {tracks.length} morceaux</span>}
              {totalSeconds > 0 && <span>· {Math.round(totalSeconds / 60)} min</span>}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center md:justify-start gap-3">
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => tracks[0] && onPlayTrack(tracks[0], true, tracks)}
                className="px-6 py-3 rounded-full bg-[#FF8547] hover:bg-[#ff945e] text-white text-sm font-bold flex items-center gap-2 shadow-lg transition disabled:opacity-45"
              >
                <Play className="w-4 h-4 fill-current" />
                Lire l'album
              </button>

              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={handlePlayShuffled}
                className="px-5 py-3 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 text-white text-sm font-semibold flex items-center gap-2 transition disabled:opacity-45"
              >
                <Shuffle className="w-4 h-4" />
                Aléatoire
              </button>
            </div>
          </div>
        </div>

        {/* Ordered Tracklist */}
        {state.loading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={`sk-album-track-${idx}`}
                className="h-14 rounded-2xl bg-[#141210] animate-pulse border border-white/[0.03]"
              />
            ))}
          </div>
        ) : tracks.length === 0 ? (
          <div className="p-8 rounded-[22px] bg-[#141210] text-sm text-white/60 text-center">
            Impossible de charger les morceaux de cet album pour le moment.
          </div>
        ) : (
          <div className="rounded-[26px] bg-[#12100E]/90 border border-white/[0.06] divide-y divide-white/[0.05] overflow-hidden">
            {tracks.map((item, idx) => {
              const active = item.id === currentTrackId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPlayTrack(item, true, tracks)}
                  className={`w-full px-4 sm:px-6 py-3.5 flex items-center gap-4 text-left transition ${
                    active ? 'bg-white/10' : 'hover:bg-white/[0.05]'
                  }`}
                >
                  <span
                    className={`w-7 text-xs font-mono text-center shrink-0 ${
                      active ? 'text-[#FF8547] font-bold' : 'text-white/45'
                    }`}
                  >
                    {item.track_position || idx + 1}
                  </span>

                  <AlbumArtwork track={item} size="sm" className="w-10 h-10 rounded-xl shrink-0" />

                  <div className="min-w-0 flex-1">
                    <div className={`text-sm font-bold truncate ${active ? 'text-[#FF8547]' : 'text-white'}`}>
                      {item.titre}
                    </div>
                    <div className="text-xs text-white/55 truncate mt-0.5">{item.artiste}</div>
                  </div>

                  <span className="text-xs font-mono text-white/50 shrink-0">
                    {formatDuration(item.duree_secondes)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}
