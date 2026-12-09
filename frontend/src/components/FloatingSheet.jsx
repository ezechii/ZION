import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Disc3, ListMusic, Music2, SlidersHorizontal, Sparkles, Star, X } from 'lucide-react';
import { AlbumArtwork } from './AlbumArtwork';

export function FloatingSheet({
  openTab,
  onClose,
  onSwitchTab,
  track,
  theme,
  queue,
  onSelectTrack,
  isFluid,
  onToggleFluid,
}) {
  return (
    <AnimatePresence>
      {openTab && (
        <>
          <motion.div
            key="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-30 bg-black/35"
          />

          <motion.aside
            key="sheet-panel"
            initial={{ opacity: 0, x: 36, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 36, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="fixed top-5 right-5 bottom-5 z-40 w-[calc(100%-2.5rem)] sm:w-[390px] zion-sheet rounded-[32px] p-6 flex flex-col justify-between overflow-y-auto text-white"
            style={{ background: theme.sheetBg }}
          >
            <div className="space-y-5">
              {/* Drag handle + Track Mini Header */}
              <div className="flex flex-col items-center">
                <div className="w-10 h-1 rounded-full bg-white/20 mb-4" />
                <div className="w-full flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AlbumArtwork track={track} size="sm" className="w-11 h-11 rounded-xl shrink-0 shadow-md" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50 truncate">
                        {openTab === 'menu' && `Now Playing · ${track.artiste}`}
                        {openTab === 'queue' && 'Transitions harmoniques'}
                        {openTab === 'lyrics' && 'LRCLIB · Paroles'}
                        {openTab === 'rate' && 'Sanctuaire ZION'}
                      </div>
                      <h3 className="zion-title text-base text-white truncate">
                        {openTab === 'queue' ? 'Auto-Mix Queue' : track.titre}
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Fermer le panneau"
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* MENU TAB (SpatialFlow 3-dots) */}
              {openTab === 'menu' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSwitchTab('rate')}
                      className="zion-tile p-4 text-left space-y-1.5"
                    >
                      <Star className="w-4 h-4" style={{ color: theme.accent }} />
                      <div className="text-xs font-bold text-white">
                        Note · {track.note_moyenne != null ? `${Number(track.note_moyenne).toFixed(1)}/10` : '—'}
                      </div>
                      <div className="text-[11px] text-white/50">Carnet &amp; Moods</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSwitchTab('queue')}
                      className="zion-tile p-4 text-left space-y-1.5"
                    >
                      <ListMusic className="w-4 h-4" style={{ color: theme.accent }} />
                      <div className="text-xs font-bold text-white">Auto-Mix</div>
                      <div className="text-[11px] text-white/50">Tri BPM &amp; Camelot</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSwitchTab('lyrics')}
                      className="zion-tile p-4 text-left space-y-1.5"
                    >
                      <Music2 className="w-4 h-4 text-white/85" />
                      <div className="text-xs font-bold text-white">Lyrics</div>
                      <div className="text-[11px] text-white/50">Synchro LRCLIB</div>
                    </button>

                    <div className="zion-tile p-4 text-left space-y-1.5">
                      <SlidersHorizontal className="w-4 h-4 text-white/85" />
                      <div className="text-xs font-bold text-white">Audio EQ</div>
                      <div className="text-[11px] text-white/50">Warm Jazz Club</div>
                    </div>
                  </div>

                  {/* Player Theme Segmented Pill (Exact SpatialFlow Fluid vs Static!) */}
                  <div className="p-4 rounded-[22px] bg-white/5 space-y-3">
                    <div className="text-xs font-semibold text-white/75 flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                      Player Theme
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-black/30">
                      <button
                        type="button"
                        onClick={() => !isFluid && onToggleFluid()}
                        className="py-2 rounded-full text-xs font-bold transition"
                        style={{
                          background: isFluid ? theme.pillBg : 'transparent',
                          color: isFluid ? '#ffffff' : 'rgba(255,255,255,0.55)',
                        }}
                      >
                        {isFluid ? '✓ Fluid' : 'Fluid'}
                      </button>
                      <button
                        type="button"
                        onClick={() => isFluid && onToggleFluid()}
                        className="py-2 rounded-full text-xs font-bold transition"
                        style={{
                          background: !isFluid ? theme.pillBg : 'transparent',
                          color: !isFluid ? '#ffffff' : 'rgba(255,255,255,0.55)',
                        }}
                      >
                        {!isFluid ? '✓ Static' : 'Static'}
                      </button>
                    </div>
                  </div>

                  {/* Track Audio Technical Pill */}
                  <div className="p-4 rounded-[22px] bg-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Disc3 className="w-4 h-4 text-white/70" />
                      <div>
                        <div className="text-xs font-bold text-white">Métadonnées Auto-Mix</div>
                        <div className="text-[11px] font-mono text-white/55">
                          {track.bpm ? `${track.bpm} BPM` : 'BPM —'} · {track.tonalite_camelot || 'Key —'} ·{' '}
                          {(track.source_type || 'flac').toUpperCase()}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* AUTO-MIX QUEUE TAB */}
              {openTab === 'queue' && (
                <div className="space-y-3">
                  <div className="p-4 rounded-[22px] bg-white/10 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold">Autoplay &amp; Auto-Mix</div>
                      <div className="text-[11px] text-white/60">Ordonnancé par BPM &amp; roue de Camelot</div>
                    </div>
                    <span
                      className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-full"
                      style={{ background: theme.pillBg, color: theme.pillText }}
                    >
                      ACTIF
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {queue.map((item, idx) => {
                      const active = item.id === track.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectTrack(item)}
                          className={`w-full p-2.5 rounded-[18px] flex items-center gap-3 text-left transition ${
                            active ? 'bg-white/15' : 'bg-white/5 hover:bg-white/10'
                          }`}
                        >
                          <AlbumArtwork track={item} size="sm" className="w-10 h-10 rounded-xl shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold truncate text-white">
                              {idx + 1}. {item.titre}
                            </div>
                            <div className="text-[11px] text-white/55 truncate">{item.artiste}</div>
                          </div>
                          <div className="text-[11px] font-mono text-white/60 shrink-0">
                            {item.bpm ? `${item.bpm}` : '—'} · {item.tonalite_camelot || '—'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* LYRICS TAB */}
              {openTab === 'lyrics' && (
                <div className="p-5 rounded-[24px] bg-white/5 space-y-4">
                  <p className="text-sm font-bold text-white/35 leading-relaxed">
                    Ambiance instrumentale ou paroles synchronisées…
                  </p>
                  <p className="text-lg font-extrabold text-white leading-snug">
                    {track.titre} — {track.artiste}
                  </p>
                  <p className="text-xs text-white/55 leading-relaxed">
                    L&apos;intégration temps réel avec le lecteur audio et l&apos;API publique LRCLIB arrive dans le
                    ticket suivant (ZION-7).
                  </p>
                </div>
              )}

              {/* RATING PREVIEW TAB (Full interactive POST /api/ratings arrives in ZION-7) */}
              {openTab === 'rate' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-[24px] bg-white/5 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-white/60">Note actuelle ZION</div>
                      <div className="text-[11px] text-white/45 mt-0.5">Échelle sur 10 par demi-points</div>
                    </div>
                    <div className="zion-title text-2xl font-mono" style={{ color: theme.accent }}>
                      {track.note_moyenne != null ? `${Number(track.note_moyenne).toFixed(1)} / 10` : '—'}
                    </div>
                  </div>

                  <div className="p-4 rounded-[24px] bg-white/5 space-y-2.5">
                    <div className="text-xs font-semibold text-white/65">Vibrations / Moods associés</div>
                    <div className="flex flex-wrap gap-2">
                      {(track.moods || []).map((mood) => (
                        <span
                          key={mood}
                          className="px-3 py-1 rounded-full text-xs font-semibold"
                          style={{ background: theme.pillBg, color: theme.pillText }}
                        >
                          {mood}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-[24px] bg-white/5 text-xs text-white/65 leading-relaxed">
                    La jauge tactile interactive 0 → 10 (pas de 0.5) et la sauvegarde asynchrone vers{' '}
                    <code className="font-mono text-white/90">POST /api/ratings</code> seront branchées au prochain
                    ticket <strong className="text-white">ZION-7</strong>.
                  </div>
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
