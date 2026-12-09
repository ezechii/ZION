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
  isFluid,
  onToggleFluid,
  onRatingSaved,
}) {
  const [liked, setLiked] = useState(Boolean(track.coup_de_coeur));
  const [savingLike, setSavingLike] = useState(false);
  const [openSheet, setOpenSheet] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const likeReqSeqRef = useRef(0);

  useEffect(() => {
    setLiked(Boolean(track.coup_de_coeur));
  }, [track.id, track.coup_de_coeur]);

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
    : Math.min(100, Math.round((currentTime / effectiveDuration) * 100));
  const remainingSeconds = Math.max(0, effectiveDuration - currentTime);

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
        className="zion-orb pointer-events-none absolute -top-28 -left-20 w-[620px] h-[620px] rounded-full blur-[140px]"
        style={{
          background: theme.orb2,
          opacity: isFluid ? 0.55 : 0,
          transition: 'background 1.1s ease, opacity 0.8s ease',
        }}
      />
      <div
        className="zion-orb pointer-events-none absolute -bottom-32 -right-20 w-[620px] h-[620px] rounded-full blur-[150px]"
        style={{
          background: theme.orb1,
          opacity: isFluid ? 0.45 : 0,
          animationDelay: '-5s',
          transition: 'background 1.1s ease, opacity 0.8s ease',
        }}
      />
      <div
        className="zion-orb pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 w-[500px] h-[500px] rounded-full blur-[160px]"
        style={{
          background: theme.orb3,
          opacity: isFluid ? 0.35 : 0,
          animationDelay: '-9s',
          transition: 'background 1.1s ease, opacity 0.8s ease',
        }}
      />

      {/* Top Navigation Bar */}
      <header className="relative z-20 w-full flex items-center justify-between px-5 sm:px-8 pt-[max(1.25rem,env(safe-area-inset-top))] pb-2">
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

      {/* Center Stage: Large Centered Album Cover + Sleek PC Controls */}
      <main className="relative z-10 flex-1 w-full flex flex-col items-center justify-center px-6 sm:px-10 pb-8">
        <div className="w-full max-w-[740px] flex flex-col items-center">
          {/* Huge Centered Album Cover (PC HD/QHD Scale) */}
          <motion.div
            key={track.id}
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: isPlaying ? 1 : 0.965 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="zion-cover-shadow rounded-[28px] overflow-hidden mb-8"
            style={{
              width: 'clamp(290px, 44vh, 420px)',
              height: 'clamp(290px, 44vh, 420px)',
            }}
          >
            <AlbumArtwork track={track} size="hero" className="w-full h-full" />
          </motion.div>

          {/* Balanced PC Row: Title + Artist (left) & Compact Translucent Pills (right) */}
          <div className="w-full flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
            <div className="text-center md:text-left min-w-0">
              <h1 className="zion-title text-3xl sm:text-4xl text-white leading-tight truncate">{track.titre}</h1>
              <p className="text-base text-white/75 font-medium mt-1 truncate">
                {track.artiste}
                {track.album ? ` · ${track.album}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleLike}
                disabled={savingLike}
                className="px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-70"
                style={{
                  background: liked ? theme.pillBg : 'rgba(255, 255, 255, 0.13)',
                  color: liked ? theme.pillText : '#ffffff',
                }}
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                {liked ? 'Aimé' : 'Like'}
              </button>

              <button
                type="button"
                onClick={() => setOpenSheet('rate')}
                className="zion-pill px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5"
              >
                <Star className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                {track.note_moyenne != null ? `${Number(track.note_moyenne).toFixed(1)} / 10` : 'Noter'}
              </button>

              <button
                type="button"
                onClick={() => setOpenSheet('lyrics')}
                className="zion-pill px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5"
              >
                <Music2 className="w-3.5 h-3.5" />
                Lyrics
              </button>

              <button
                type="button"
                onClick={() => setOpenSheet('queue')}
                className="zion-pill px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5"
              >
                <ListMusic className="w-3.5 h-3.5" />
                Auto-Mix
              </button>
            </div>
          </div>

          {/* Sleek PC Scrubbing Bar + Live Visualizer & Codec Badge */}
          <div className="w-full mb-5">
            <input
              type="range"
              min="0"
              max="100"
              value={progressPct}
              disabled={Boolean(track.is_live)}
              onChange={(e) => onSeekPercent(Number(e.target.value))}
              aria-label="Progression du morceau"
              className="w-full h-1.5 accent-white cursor-pointer disabled:opacity-60"
            />
            <div className="flex items-center justify-between mt-2 text-[11px] font-mono font-semibold text-white/75">
              <span>{track.is_live ? 'LIVE' : formatDuration(currentTime)}</span>

              <div className="flex items-center gap-2">
                <AudioVisualizer levels={levels} accent={theme.accent} isPlaying={isPlaying} />
                <span className="px-3 py-0.5 rounded-full bg-white/15 text-[10px] tracking-widest uppercase font-bold text-white/90">
                  {playbackMode === 'local_lossless'
                    ? `${track.local_format || 'FLAC'} LOCAL · LOSSLESS`
                    : playbackMode === 'live_flac' || track.is_live
                      ? 'FLAC LIVE · 16-BIT'
                      : playbackMode === 'audius_320'
                        ? 'AUDIUS · 320 KBPS'
                        : playbackMode === 'preview_fallback'
                          ? 'EXTRAIT · RESTREINT PAR LE LABEL'
                          : 'AUDIO INTÉGRAL · HQ'}
                </span>
              </div>

              <span>{track.is_live ? '∞' : `-${formatDuration(remainingSeconds)}`}</span>
            </div>

            {audioError && (
              <div className="text-center text-xs text-amber-200/90 mt-2">{audioError}</div>
            )}
          </div>

          {/* Refined Desktop + Touch Mobile Transport Row */}
          <div className="w-full grid grid-cols-1 sm:grid-cols-3 items-center gap-4">
            {/* Left: Shuffle / Repeat */}
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                aria-label="Lecture aléatoire"
                className="w-9 h-9 rounded-full zion-pill flex items-center justify-center text-white/80"
              >
                <Shuffle className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Répéter"
                className="w-9 h-9 rounded-full zion-pill flex items-center justify-center text-white/80"
              >
                <Repeat className="w-4 h-4" />
              </button>
            </div>

            {/* Center: Expressive Transport (generous touch targets on mobile, compact on PC) */}
            <div className="flex items-center justify-center gap-4 sm:gap-3">
              <button
                type="button"
                onClick={onPrev}
                aria-label="Morceau précédent"
                className="w-14 h-12 sm:w-11 sm:h-11 rounded-full zion-pill flex items-center justify-center"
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
                className="w-16 h-16 sm:w-14 sm:h-14 flex items-center justify-center text-white shadow-xl"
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
                className="w-14 h-12 sm:w-11 sm:h-11 rounded-full zion-pill flex items-center justify-center"
              >
                <SkipForward className="w-5 h-5 fill-current" />
              </button>
            </div>

            {/* Right: Desktop Volume (hidden on touch phones) */}
            <div className="hidden sm:flex items-center justify-end gap-2">
              <Volume2 className="w-4 h-4 text-white/75 shrink-0" />
              <input
                type="range"
                min="0"
                max="100"
                value={volume}
                onChange={(e) => onChangeVolume(Number(e.target.value))}
                aria-label="Volume"
                className="w-24 h-1 accent-white cursor-pointer"
              />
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
