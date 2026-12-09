import React from 'react';
import { motion } from 'framer-motion';
import { Pause, Play, SkipForward } from 'lucide-react';
import { AlbumArtwork } from './AlbumArtwork';
import { useTrackTheme } from '../utils/theme';

export function MiniPlayer({ track, isPlaying, onTogglePlay, onNext, onOpenFullscreen }) {
  const theme = useTrackTheme(track);
  if (!track) return null;

  return (
    <div className="fixed bottom-[76px] md:bottom-5 inset-x-0 z-20 flex justify-center px-3.5 md:px-5 pointer-events-none">
      <motion.div
        layout
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={onOpenFullscreen}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onOpenFullscreen()}
        className="pointer-events-auto w-full max-w-2xl rounded-full px-3.5 py-2.5 flex items-center justify-between gap-4 cursor-pointer shadow-2xl border border-white/15"
        style={{
          background: theme.miniBg,
          backdropFilter: 'blur(28px)',
          WebkitBackdropFilter: 'blur(28px)',
          transition: 'background 0.8s ease',
        }}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <AlbumArtwork track={track} size="sm" className="w-11 h-11 rounded-full shrink-0 shadow-md" />
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">{track.titre}</div>
            <div className="text-xs text-white/70 truncate">
              {track.artiste} · Cliquer pour ouvrir en Plein Écran
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 pr-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePlay();
            }}
            aria-label={isPlaying ? 'Pause' : 'Lecture'}
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            aria-label="Morceau suivant"
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>
        </div>
      </motion.div>
    </div>
  );
}
