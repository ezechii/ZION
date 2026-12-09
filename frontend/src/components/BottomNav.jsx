import React from 'react';
import { Compass, Disc3, PlayCircle, Radio } from 'lucide-react';

export function BottomNav({ viewMode, onGoHome, onJumpLive, onStartAutoMix, onOpenPlayer }) {
  return (
    <nav
      aria-label="Navigation mobile"
      className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-black/90 border-t border-white/10 px-3 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]"
      style={{ backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)' }}
    >
      <div className="grid grid-cols-4 gap-1">
        <button
          type="button"
          onClick={onGoHome}
          className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl text-[11px] font-semibold transition ${
            viewMode === 'home' ? 'text-white bg-white/10' : 'text-white/55'
          }`}
        >
          <Compass className="w-5 h-5" />
          <span>Accueil</span>
        </button>

        <button
          type="button"
          onClick={onJumpLive}
          className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl text-[11px] font-semibold text-white/65 active:bg-white/10 transition"
        >
          <Radio className="w-5 h-5 text-emerald-400" />
          <span>Live</span>
        </button>

        <button
          type="button"
          onClick={onStartAutoMix}
          className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl text-[11px] font-semibold text-white/65 active:bg-white/10 transition"
        >
          <Disc3 className="w-5 h-5" />
          <span>Auto-Mix</span>
        </button>

        <button
          type="button"
          onClick={onOpenPlayer}
          className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl text-[11px] font-semibold transition ${
            viewMode === 'player' ? 'text-white bg-white/10' : 'text-white/65'
          }`}
        >
          <PlayCircle className="w-5 h-5" />
          <span>Lecteur</span>
        </button>
      </div>
    </nav>
  );
}
