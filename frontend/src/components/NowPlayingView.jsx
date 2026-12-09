import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronDown,
  ListMusic,
  Loader2,
  Maximize2,
  Minimize2,
  MoreVertical,
  Music2,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Star,
  ThumbsUp,
  Volume2,
} from 'lucide-react';
import { AlbumArtwork } from './AlbumArtwork';
import { AudioVisualizer } from './AudioVisualizer';
import { FloatingSheet } from './FloatingSheet';
import { submitRating } from '../services/api';
import { fetchLyrics } from '../services/enrichment';
import { formatDuration, useTrackTheme } from '../utils/theme';

export function NowPlayingView({
  track,
  queue,
  isPlaying,
  isBuffering,
  currentTime,
  duration,
  levels,
  audioError,
  playbackMode = 'youtube_full',
  volume,
  eqPreset,
  onChangeVolume,
  onChangeEqPreset,
  onSeekPercent,
  onTogglePlay,
  onPrev,
  onNext,
  onMinimize,
  onSelectTrack,
  onOpenArtist,
  onOpenAlbum,
  isFluid,
  onToggleFluid,
  onRatingSaved,
}) {
  const [liked, setLiked] = useState(Boolean(track.coup_de_coeur));
  const [savingLike, setSavingLike] = useState(false);
  const [openSheet, setOpenSheet] = useState(null);
  const [ambientTab, setAmbientTab] = useState('lyrics');
  const [coverOnlyMode, setCoverOnlyMode] = useState(() => {
    try {
      return window.localStorage.getItem('zion_cover_only_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [lyricsState, setLyricsState] = useState({ loading: false, status: 'idle', synced: [], plain: null });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const likeReqSeqRef = useRef(0);
  const trackMetaRef = useRef(track);
  trackMetaRef.current = track;

  const toggleCoverOnlyMode = () => {
    setCoverOnlyMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('zion_cover_only_mode', next ? 'true' : 'false');
      } catch {
        // Ignoré si stockage restreint
      }
      return next;
    });
  };

  useEffect(() => {
    setLiked(Boolean(track.coup_de_coeur));
  }, [track.id, track.coup_de_coeur]);

  useEffect(() => {
    const targetTrack = trackMetaRef.current;
    if (!targetTrack) return;
    let cancelled = false;
    setLyricsState({ loading: true, status: 'loading', synced: [], plain: null });
    fetchLyrics(targetTrack)
      .then((res) => {
        if (!cancelled) {
          setLyricsState({ loading: false, ...res });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLyricsState({ loading: false, status: 'not_found', synced: [], plain: null });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [track.id, track.artiste, track.titre]);

  const handleToggleLike = async () => {
    if (savingLike) return;
    const reqId = ++likeReqSeqRef.current;
    const nextLiked = !liked;
    const rawScore = track.note_moyenne != null ? Number(track.note_moyenne) : 9.0;
    const nextScore = Math.max(0, Math.min(10, Math.round(rawScore * 2) / 2));
    setLiked(nextLiked);
    setSavingLike(true);

    try {
      await submitRating({
        track,
        track_id: track.id,
        score_sur_10: nextScore,
        coup_de_coeur: nextLiked,
        journal_reflexion: track.journal_reflexion || null,
        moods: track.moods?.length ? track.moods : [],
      });

      if (reqId === likeReqSeqRef.current && onRatingSaved) {
        onRatingSaved({
          track,
          trackId: track.id,
          score_sur_10: nextScore,
          coup_de_coeur: nextLiked,
          moods: track.moods?.length ? track.moods : [],
          journal_reflexion: track.journal_reflexion || null,
        });
      }
    } finally {
      if (reqId === likeReqSeqRef.current) {
        setSavingLike(false);
      }
    }
  };

  const theme = useTrackTheme(track);
  const effectiveDuration = duration > 0 ? duration : track.duree_secondes || 30;
  const progressPct = track.is_live
    ? 100
    : Math.max(0, Math.min(100, (currentTime / effectiveDuration) * 100));
  const remainingSeconds = Math.max(0, effectiveDuration - currentTime);

  const activeLyricIndex = lyricsState.synced.reduce(
    (acc, line, idx) => (currentTime >= line.time ? idx : acc),
    0
  );
  const currentQueueIdx = Array.isArray(queue) ? queue.findIndex((item) => item?.id === track.id) : -1;
  const upcomingQueue = Array.isArray(queue)
    ? (currentQueueIdx >= 0 ? [...queue.slice(currentQueueIdx + 1), ...queue.slice(0, currentQueueIdx)] : queue)
        .filter((item) => item && item.id !== track.id)
        .slice(0, 6)
    : [];

  const toggleBrowserFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen API unavailable in restricted environments
    }
  };

  return (
    <motion.section
      key="now-playing-screen"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 w-screen h-screen overflow-hidden flex flex-col justify-between text-white select-none"
      style={{
        background: isFluid ? theme.bgFluid : theme.bgStatic,
        transition: 'background 1.1s cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {/* Dynamic Fluid Orbs (extractions réelles de la pochette en mode Fluid) */}
      <div
        className="zion-orb pointer-events-none absolute -top-28 -left-20 w-[52vw] h-[52vw] max-w-[1050px] max-h-[1050px] rounded-full blur-[160px]"
        style={{
          background: theme.orb2,
          opacity: isFluid ? 0.55 : 0,
          transition: 'background 1.1s ease, opacity 0.8s ease',
        }}
      />
      <div
        className="zion-orb pointer-events-none absolute -bottom-32 -right-20 w-[52vw] h-[52vw] max-w-[1050px] max-h-[1050px] rounded-full blur-[170px]"
        style={{
          background: theme.orb1,
          opacity: isFluid ? 0.45 : 0,
          animationDelay: '-5s',
          transition: 'background 1.1s ease, opacity 0.8s ease',
        }}
      />
      <div
        className="zion-orb pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 w-[44vw] h-[44vw] max-w-[900px] max-h-[900px] rounded-full blur-[180px]"
        style={{
          background: theme.orb3,
          opacity: isFluid ? 0.35 : 0,
          animationDelay: '-9s',
          transition: 'background 1.1s ease, opacity 0.8s ease',
        }}
      />

      {/* Top Navigation Bar */}
      <header className="relative z-20 w-full flex items-center justify-between px-5 sm:px-8 xl:px-14 2xl:px-24 pt-[max(1.25rem,env(safe-area-inset-top))] pb-2">
        <button
          type="button"
          onClick={onMinimize}
          aria-label="Retour à l'accueil"
          className="w-10 h-10 rounded-full zion-pill flex items-center justify-center"
        >
          <ChevronDown className="w-5 h-5" />
        </button>

        <span className="text-xs font-bold tracking-[0.24em] uppercase text-white/85">NOW PLAYING</span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleCoverOnlyMode}
            aria-pressed={coverOnlyMode}
            aria-label={coverOnlyMode ? 'Afficher paroles et file' : 'Mode pochette seule'}
            title={coverOnlyMode ? 'Afficher paroles et file' : 'Mode pochette seule'}
            className="hidden xl:flex h-10 px-3.5 rounded-full zion-pill items-center gap-2 text-xs font-semibold"
          >
            {coverOnlyMode ? <PanelRightOpen className="w-4 h-4" /> : <PanelRightClose className="w-4 h-4" />}
            <span>{coverOnlyMode ? 'Paroles & File' : 'Pochette seule'}</span>
          </button>
          <button
            type="button"
            onClick={toggleBrowserFullscreen}
            aria-label="Basculer le plein écran"
            className="w-10 h-10 rounded-full zion-pill flex items-center justify-center"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setOpenSheet(openSheet === 'menu' ? null : 'menu')}
            aria-label="Options du lecteur"
            className="w-10 h-10 rounded-full zion-pill flex items-center justify-center"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Stage: Centered Cover-Only Mode or Cinema Split Layout on XL / 2K QHD */}
      <main className="relative z-10 flex-1 min-h-0 w-full flex items-center justify-center px-6 sm:px-10 xl:px-14 2xl:px-24 pb-6 xl:pb-10 2xl:pb-14">
        <div
          className={
            coverOnlyMode
              ? 'w-full max-w-[740px] xl:max-w-[920px] 2xl:max-w-[1120px] flex flex-col justify-center gap-6 2xl:gap-8'
              : 'w-full max-w-[740px] xl:max-w-[1440px] 2xl:max-w-[1720px] flex flex-col justify-center gap-6 xl:gap-8 2xl:gap-12'
          }
        >
          {/* Upper Stage */}
          <div
            className={
              coverOnlyMode
                ? 'flex flex-col items-center gap-6 2xl:gap-7'
                : 'flex flex-col items-center xl:grid xl:grid-cols-[auto_minmax(0,1fr)] xl:items-center xl:gap-14 2xl:gap-20'
            }
          >
            <motion.div
              key={track.id}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: isPlaying ? 1 : 0.965 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              className={`zion-cover-shadow rounded-[28px] xl:rounded-[34px] overflow-hidden shrink-0 ${
                coverOnlyMode
                  ? 'w-[clamp(260px,40vh,400px)] h-[clamp(260px,40vh,400px)] xl:w-[clamp(360px,47vh,480px)] xl:h-[clamp(360px,47vh,480px)] 2xl:w-[clamp(440px,48vh,620px)] 2xl:h-[clamp(440px,48vh,620px)]'
                  : 'w-[clamp(260px,40vh,400px)] h-[clamp(260px,40vh,400px)] xl:w-[clamp(340px,47vh,470px)] xl:h-[clamp(340px,47vh,470px)] 2xl:w-[clamp(440px,46vh,600px)] 2xl:h-[clamp(440px,46vh,600px)]'
              }`}
            >
              <AlbumArtwork track={track} size="hero" className="w-full h-full" />
            </motion.div>

            {/* Editorial Metadata & Optional Ambient Card */}
            <div
              className={`w-full min-w-0 flex flex-col gap-5 2xl:gap-7 ${
                coverOnlyMode ? 'items-center' : 'items-center xl:items-start'
              }`}
            >
              <div
                className={`w-full flex flex-col gap-4 2xl:gap-5 ${
                  coverOnlyMode
                    ? 'md:flex-row md:items-end justify-between'
                    : 'md:flex-row xl:flex-col md:items-end xl:items-start justify-between'
                }`}
              >
                <div className="text-center md:text-left min-w-0 w-full">
                  <h1
                    className={`zion-title text-white leading-[1.06] truncate ${
                      coverOnlyMode
                        ? 'text-3xl sm:text-4xl 2xl:text-5xl'
                        : 'text-3xl sm:text-4xl xl:text-5xl 2xl:text-[3.75rem]'
                    }`}
                  >
                    {track.titre}
                  </h1>
                  <p className="text-base sm:text-lg 2xl:text-xl text-white/75 font-medium mt-1.5 2xl:mt-2 truncate flex flex-wrap items-center justify-center md:justify-start gap-x-1.5">
                    {!track.is_live && !track.is_local_file && onOpenArtist ? (
                      <button
                        type="button"
                        onClick={() => onOpenArtist({ id: track.deezer_artist_id, name: track.artiste })}
                        className="hover:text-white hover:underline underline-offset-4 transition truncate"
                      >
                        {track.artiste}
                      </button>
                    ) : (
                      <span>{track.artiste}</span>
                    )}
                    {track.album && (
                      <>
                        <span>·</span>
                        {!track.is_live && !track.is_local_file && onOpenAlbum ? (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenAlbum({
                                id: track.deezer_album_id,
                                title: track.album,
                                artist: track.artiste,
                                artist_id: track.deezer_artist_id,
                                cover: track.url_pochette,
                              })
                            }
                            className="hover:text-white hover:underline underline-offset-4 transition truncate"
                          >
                            {track.album}
                          </button>
                        ) : (
                          <span className="truncate">{track.album}</span>
                        )}
                      </>
                    )}
                  </p>
                </div>

                <div
                  className={`flex flex-wrap items-center justify-center md:justify-end gap-2 2xl:gap-2.5 shrink-0 ${
                    coverOnlyMode ? '' : 'xl:justify-start'
                  }`}
                >
                  <button
                    type="button"
                    onClick={handleToggleLike}
                    disabled={savingLike}
                    className="px-3.5 py-2 2xl:px-4 2xl:py-2.5 rounded-full text-xs 2xl:text-sm font-semibold flex items-center gap-1.5 transition disabled:opacity-70"
                    style={{
                      background: liked ? theme.pillBg : 'rgba(255, 255, 255, 0.13)',
                      color: liked ? theme.pillText : '#ffffff',
                    }}
                  >
                    <ThumbsUp className="w-3.5 h-3.5 2xl:w-4 2xl:h-4" />
                    {liked ? 'Aimé' : 'Like'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setOpenSheet('rate')}
                    className="zion-pill px-3.5 py-2 2xl:px-4 2xl:py-2.5 rounded-full text-xs 2xl:text-sm font-semibold flex items-center gap-1.5"
                  >
                    <Star className="w-3.5 h-3.5 2xl:w-4 2xl:h-4" style={{ color: theme.accent }} />
                    {track.note_moyenne != null ? `${Number(track.note_moyenne).toFixed(1)} / 10` : 'Noter'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setOpenSheet('lyrics')}
                    className="zion-pill px-3.5 py-2 2xl:px-4 2xl:py-2.5 rounded-full text-xs 2xl:text-sm font-semibold flex items-center gap-1.5"
                  >
                    <Music2 className="w-3.5 h-3.5 2xl:w-4 2xl:h-4" />
                    Lyrics
                  </button>

                  <button
                    type="button"
                    onClick={() => setOpenSheet('queue')}
                    className="zion-pill px-3.5 py-2 2xl:px-4 2xl:py-2.5 rounded-full text-xs 2xl:text-sm font-semibold flex items-center gap-1.5"
                  >
                    <ListMusic className="w-3.5 h-3.5 2xl:w-4 2xl:h-4" />
                    Auto-Mix
                  </button>
                </div>
              </div>

              {/* Cinema Split Ambient Card (Desktop XL / 2K QHD when Cover-Only is off) */}
              {!coverOnlyMode && (
              <div className="hidden xl:flex flex-col w-full rounded-[28px] bg-white/[0.06] backdrop-blur-2xl border border-white/[0.09] p-5 2xl:p-7">
                <div className="flex items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-1 p-1 rounded-full bg-black/25 border border-white/10">
                    <button
                      type="button"
                      onClick={() => setAmbientTab('lyrics')}
                      className={`px-3.5 py-1.5 rounded-full text-xs 2xl:text-sm font-semibold transition ${
                        ambientTab === 'lyrics' ? 'bg-white text-black shadow-sm' : 'text-white/75 hover:text-white'
                      }`}
                    >
                      Paroles
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmbientTab('queue')}
                      className={`px-3.5 py-1.5 rounded-full text-xs 2xl:text-sm font-semibold transition ${
                        ambientTab === 'queue' ? 'bg-white text-black shadow-sm' : 'text-white/75 hover:text-white'
                      }`}
                    >
                      À suivre ({upcomingQueue.length})
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpenSheet(ambientTab)}
                    className="text-xs font-semibold text-white/60 hover:text-white transition"
                  >
                    Déplier →
                  </button>
                </div>

                <div className="mt-4 h-[175px] 2xl:h-[290px] overflow-y-auto pr-2">
                  {ambientTab === 'lyrics' ? (
                    lyricsState.loading ? (
                      <div className="h-full flex items-center gap-2 text-sm text-white/60">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Recherche des paroles synchronisées…
                      </div>
                    ) : lyricsState.synced.length > 0 ? (
                      <div className="space-y-2.5 py-1">
                        {lyricsState.synced.map((line, idx) => {
                          const active = idx === activeLyricIndex;
                          return (
                            <p
                              key={`${line.time}-${idx}`}
                              className={`transition-all duration-300 ${
                                active
                                  ? 'text-white text-base 2xl:text-xl font-bold'
                                  : 'text-white/40 text-sm 2xl:text-base font-medium'
                              }`}
                            >
                              {line.text}
                            </p>
                          );
                        })}
                      </div>
                    ) : lyricsState.plain ? (
                      <p className="text-sm 2xl:text-base leading-relaxed text-white/80 whitespace-pre-line font-medium">
                        {lyricsState.plain}
                      </p>
                    ) : (
                      <div className="h-full flex flex-col justify-center gap-2 text-white/65">
                        <p className="text-sm 2xl:text-base font-medium">
                          {track.is_live
                            ? 'Flux radio en direct · sans paroles synchronisées.'
                            : 'Aucune parole synchronisée disponible pour ce titre.'}
                        </p>
                        {upcomingQueue.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setAmbientTab('queue')}
                            className="self-start text-xs 2xl:text-sm font-semibold underline underline-offset-4 text-white/80 hover:text-white"
                          >
                            Voir les {upcomingQueue.length} titres à suivre
                          </button>
                        )}
                      </div>
                    )
                  ) : upcomingQueue.length === 0 ? (
                    <div className="h-full flex items-center text-sm text-white/60">
                      La file Auto-Mix se mettra à jour dès le prochain titre.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 2xl:grid-cols-2 gap-2">
                      {upcomingQueue.map((item) => (
                        <button
                          key={`upcoming-${item.id}`}
                          type="button"
                          onClick={() => onSelectTrack(item)}
                          className="w-full p-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.11] flex items-center gap-3 text-left transition"
                        >
                          <AlbumArtwork track={item} size="sm" className="w-10 h-10 rounded-xl shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs 2xl:text-sm font-bold text-white truncate">{item.titre}</div>
                            <div className="text-[11px] 2xl:text-xs text-white/60 truncate">{item.artiste}</div>
                          </div>
                          <span className="text-[11px] font-mono text-white/50 shrink-0">
                            {formatDuration(item.duree_secondes)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              )}
            </div>
          </div>

          {/* Bottom Dock: Apple Music / iTunes Translucent Progress & Transport */}
          <div className="w-full flex flex-col gap-4 2xl:gap-5">
            <div className="w-full">
              <div className="group relative w-full h-6 flex items-center">
                <div className="w-full h-[6px] group-hover:h-[10px] rounded-full bg-white/20 backdrop-blur-md overflow-hidden transition-all duration-200">
                  <div
                    className="h-full rounded-full bg-white/75 group-hover:bg-white/95 transition-[width,background-color] duration-150"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.1"
                  value={progressPct}
                  disabled={Boolean(track.is_live)}
                  onChange={(e) => onSeekPercent(Number(e.target.value))}
                  aria-label="Progression du morceau"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
                />
              </div>
              <div className="flex items-center justify-between mt-1.5 text-[11px] 2xl:text-xs font-mono font-semibold text-white/75">
                <span>{track.is_live ? 'LIVE' : formatDuration(currentTime)}</span>

                <div className="flex items-center gap-2.5">
                  <AudioVisualizer levels={levels} accent={theme.accent} isPlaying={isPlaying} />
                  <span className="px-3 py-0.5 rounded-full bg-white/15 text-[10px] 2xl:text-[11px] tracking-widest uppercase font-bold text-white/90">
                    {playbackMode === 'local_lossless'
                      ? `${track.local_format || 'FLAC'} LOCAL · LOSSLESS`
                      : playbackMode === 'live_flac' || track.is_live
                        ? 'FLAC LIVE · 16-BIT'
                        : playbackMode === 'audius_320'
                          ? 'AUDIUS · 320 KBPS'
                          : playbackMode === 'preview_fallback'
                            ? audioError && audioError.includes('Lancer-ZION.bat')
                              ? 'SERVEUR ARRÊTÉ · EXTRAIT 30S'
                              : 'EXTRAIT · RESTREINT PAR LE LABEL'
                            : 'AUDIO INTÉGRAL · HQ'}
                  </span>
                </div>

                <span>{track.is_live ? '∞' : `-${formatDuration(remainingSeconds)}`}</span>
              </div>

              {audioError && (
                <div className="text-center text-xs text-amber-200/90 mt-2">{audioError}</div>
              )}
            </div>

            <div className="w-full grid grid-cols-1 sm:grid-cols-3 items-center gap-4">
              {/* Left: Shuffle / Repeat */}
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Lecture aléatoire"
                  className="w-9 h-9 2xl:w-10 2xl:h-10 rounded-full zion-pill flex items-center justify-center text-white/80"
                >
                  <Shuffle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Répéter"
                  className="w-9 h-9 2xl:w-10 2xl:h-10 rounded-full zion-pill flex items-center justify-center text-white/80"
                >
                  <Repeat className="w-4 h-4" />
                </button>
              </div>

              {/* Center: Expressive Transport */}
              <div className="flex items-center justify-center gap-4 sm:gap-3 2xl:gap-4">
                <button
                  type="button"
                  onClick={onPrev}
                  aria-label="Morceau précédent"
                  className="w-14 h-12 sm:w-11 sm:h-11 2xl:w-12 2xl:h-12 rounded-full zion-pill flex items-center justify-center"
                >
                  <SkipBack className="w-5 h-5 fill-current" />
                </button>

                <motion.button
                  type="button"
                  onClick={onTogglePlay}
                  aria-label={isPlaying ? 'Pause' : 'Lecture'}
                  animate={{ borderRadius: isPlaying ? '20px' : '32px' }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                  className="w-16 h-16 sm:w-14 sm:h-14 2xl:w-16 2xl:h-16 flex items-center justify-center text-white shadow-xl"
                  style={{ background: theme.accent }}
                >
                  {isBuffering ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-6 h-6 fill-current" />
                  ) : (
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  )}
                </motion.button>

                <button
                  type="button"
                  onClick={onNext}
                  aria-label="Morceau suivant"
                  className="w-14 h-12 sm:w-11 sm:h-11 2xl:w-12 2xl:h-12 rounded-full zion-pill flex items-center justify-center"
                >
                  <SkipForward className="w-5 h-5 fill-current" />
                </button>
              </div>

              {/* Right: Desktop Translucent Volume Bar */}
              <div className="hidden sm:flex items-center justify-end gap-2.5">
                <Volume2 className="w-4 h-4 2xl:w-5 2xl:h-5 text-white/75 shrink-0" />
                <div className="group relative w-24 xl:w-32 2xl:w-40 h-5 flex items-center">
                  <div className="w-full h-[5px] group-hover:h-[8px] rounded-full bg-white/20 backdrop-blur-md overflow-hidden transition-all duration-200">
                    <div
                      className="h-full rounded-full bg-white/75 group-hover:bg-white/95 transition-[width,background-color] duration-150"
                      style={{ width: `${Math.max(0, Math.min(100, Number(volume) || 0))}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={volume}
                    onChange={(e) => onChangeVolume(Number(e.target.value))}
                    aria-label="Volume"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Harmonized Floating Rounded Sheet */}
      <FloatingSheet
        openTab={openSheet}
        onClose={() => setOpenSheet(null)}
        onSwitchTab={setOpenSheet}
        track={track}
        theme={theme}
        queue={queue}
        onSelectTrack={(item) => onSelectTrack(item)}
        isFluid={isFluid}
        onToggleFluid={onToggleFluid}
        eqPreset={eqPreset}
        onChangeEqPreset={onChangeEqPreset}
        currentTime={currentTime}
        playbackMode={playbackMode}
        onRatingSaved={onRatingSaved}
      />
    </motion.section>
  );
}
