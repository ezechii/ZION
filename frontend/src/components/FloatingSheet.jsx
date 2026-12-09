import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Disc3, KeyRound, ListMusic, Music2, SlidersHorizontal, Sparkles, Star, X } from 'lucide-react';
import { EQ_PRESETS } from '../hooks/useAudioEngine';
import { getStoredYouTubeApiKey, setStoredYouTubeApiKey } from '../services/api';
import { fetchLyrics } from '../services/enrichment';
import { AlbumArtwork } from './AlbumArtwork';
import { RatingPanel } from './RatingPanel';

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
  eqPreset,
  onChangeEqPreset,
  currentTime,
  playbackMode = 'youtube_full',
  onRatingSaved,
}) {
  const [lyricsState, setLyricsState] = useState({ loading: false, status: 'idle', synced: [], plain: null });
  const [ytApiKeyInput, setYtApiKeyInput] = useState(() => getStoredYouTubeApiKey());
  const [savedKeyNotice, setSavedKeyNotice] = useState(null);

  const hasCustomKey = Boolean(getStoredYouTubeApiKey());

  const handleSaveApiKey = (e) => {
    e.preventDefault();
    const cleaned = ytApiKeyInput.trim();
    setStoredYouTubeApiKey(cleaned);
    setSavedKeyNotice(cleaned ? 'Clé enregistrée pour les prochaines résolutions.' : 'Clé effacée : retour au mode automatique.');
    setTimeout(() => setSavedKeyNotice(null), 3500);
  };

  const handleClearApiKey = () => {
    setYtApiKeyInput('');
    setStoredYouTubeApiKey('');
    setSavedKeyNotice('Clé effacée : retour au mode automatique.');
    setTimeout(() => setSavedKeyNotice(null), 3500);
  };

  useEffect(() => {
    if (openTab !== 'lyrics' || !track) return;
    let cancelled = false;
    setLyricsState({ loading: true, status: 'loading', synced: [], plain: null });
    fetchLyrics(track).then((res) => {
      if (!cancelled) {
        setLyricsState({ loading: false, ...res });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [openTab, track]);

  const activeLyricIndex = lyricsState.synced.reduce(
    (acc, line, idx) => (currentTime >= line.time ? idx : acc),
    0
  );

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
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 28, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="fixed left-3 right-3 bottom-3 max-h-[82vh] sm:left-auto sm:top-5 sm:right-5 sm:bottom-5 sm:max-h-none z-40 sm:w-[400px] zion-sheet rounded-[32px] p-5 sm:p-6 flex flex-col justify-between overflow-y-auto text-white"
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
                        {openTab === 'rate' && 'Noter dans ZION'}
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
                        Noter · {track.note_moyenne != null ? `${Number(track.note_moyenne).toFixed(1)}/10` : '—'}
                      </div>
                      <div className="text-[11px] text-white/50">Jauge, Moods &amp; Journal</div>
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
                      <div className="text-[11px] text-white/50">API LRCLIB</div>
                    </button>

                    <div className="zion-tile p-4 text-left space-y-1.5">
                      <SlidersHorizontal className="w-4 h-4 text-white/85" />
                      <div className="text-xs font-bold text-white">Audio EQ</div>
                      <div className="text-[11px] text-white/50">{EQ_PRESETS[eqPreset]?.label}</div>
                    </div>
                  </div>

                  {/* Web Audio EQ Preset Selector */}
                  <div className="p-4 rounded-[22px] bg-white/5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-white/75 flex items-center gap-2">
                        <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                        Profil Égaliseur (Web Audio)
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-full bg-black/30">
                      {Object.entries(EQ_PRESETS).map(([key, preset]) => {
                        const active = eqPreset === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => onChangeEqPreset(key)}
                            className="py-2 px-2 rounded-full text-[11px] font-bold transition truncate"
                            style={{
                              background: active ? theme.pillBg : 'transparent',
                              color: active ? '#ffffff' : 'rgba(255,255,255,0.55)',
                            }}
                          >
                            {preset.label.split(' ')[0]}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-white/45 leading-relaxed">
                      {playbackMode === 'youtube_full'
                        ? 'Actif sur les fichiers locaux Lossless, radios FLAC, Audius 320 kbps et aperçus ; géré par le flux studio sur ce titre.'
                        : 'Égaliseur 3 bandes actif en temps réel sur ce flux Hi-Fi.'}
                    </p>
                  </div>

                  {/* Player Theme Segmented Pill (Fluid vs Static) */}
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

                  {/* Source Audio & Clé YouTube Data API v3 (optionnel) */}
                  <form onSubmit={handleSaveApiKey} className="p-4 rounded-[22px] bg-white/5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-white/80 flex items-center gap-2">
                        <KeyRound className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                        Source Audio &amp; Clé YouTube API
                      </div>
                      <span
                        className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full"
                        style={{
                          background: hasCustomKey ? theme.pillBg : 'rgba(16, 185, 129, 0.16)',
                          color: hasCustomKey ? theme.pillText : '#6ee7b7',
                        }}
                      >
                        {hasCustomKey ? 'Clé personnelle' : 'Auto sans clé'}
                      </span>
                    </div>

                    <p className="text-[11px] text-white/50 leading-relaxed">
                      Optionnel : renseigne ta clé YouTube Data API v3 pour utiliser ton propre quota de recherche audio.
                    </p>

                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        value={ytApiKeyInput}
                        onChange={(e) => setYtApiKeyInput(e.target.value)}
                        placeholder="AIzaSy… (laisser vide = automatique)"
                        aria-label="Clé YouTube Data API v3 optionnelle"
                        className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-black/35 text-xs text-white placeholder:text-white/35 outline-none border border-white/10 focus:border-white/25 transition"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-full text-xs font-bold transition shrink-0 flex items-center gap-1"
                        style={{ background: theme.pillBg, color: theme.pillText }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        OK
                      </button>
                      {hasCustomKey && (
                        <button
                          type="button"
                          onClick={handleClearApiKey}
                          aria-label="Effacer la clé API"
                          className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {savedKeyNotice && (
                      <div className="text-[11px] text-emerald-300 font-medium">{savedKeyNotice}</div>
                    )}
                  </form>

                  {/* Track Audio Technical Pill */}
                  <div className="p-4 rounded-[22px] bg-white/5 flex items-center gap-3">
                    <Disc3 className="w-4 h-4 text-white/70 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-white">Métadonnées Auto-Mix</div>
                      <div className="text-[11px] font-mono text-white/55">
                        {track.bpm ? `${track.bpm} BPM` : 'BPM —'} · {track.tonalite_camelot || 'Key —'} ·{' '}
                        {(track.source_type || 'flac').toUpperCase()}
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

              {/* LYRICS TAB (Live LRCLIB) */}
              {openTab === 'lyrics' && (
                <div className="p-5 rounded-[24px] bg-white/[0.06] space-y-3 max-h-[68vh] overflow-y-auto">
                  {lyricsState.loading && (
                    <p className="text-xs text-white/60">Recherche des paroles sur LRCLIB…</p>
                  )}

                  {!lyricsState.loading && lyricsState.status === 'live' && (
                    <p className="text-xs text-white/65 leading-relaxed">
                      Lecture d&apos;une radio en direct : les paroles synchronisées ne sont pas disponibles pour les
                      flux live.
                    </p>
                  )}

                  {!lyricsState.loading && lyricsState.status === 'instrumental' && (
                    <p className="text-sm font-bold text-white/80 leading-relaxed">
                      Morceau instrumental (aucune parole enregistrée).
                    </p>
                  )}

                  {!lyricsState.loading && lyricsState.synced.length > 0 && (
                    <div className="space-y-3">
                      {lyricsState.synced.map((line, i) => (
                        <p
                          key={`${line.time}-${i}`}
                          className={`transition-all leading-snug ${
                            i === activeLyricIndex
                              ? 'text-white text-base font-extrabold'
                              : 'text-white/40 text-sm font-semibold'
                          }`}
                        >
                          {line.text}
                        </p>
                      ))}
                    </div>
                  )}

                  {!lyricsState.loading && lyricsState.synced.length === 0 && lyricsState.plain && (
                    <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-white/80">
                      {lyricsState.plain}
                    </pre>
                  )}

                  {!lyricsState.loading &&
                    lyricsState.synced.length === 0 &&
                    !lyricsState.plain &&
                    lyricsState.status !== 'instrumental' &&
                    lyricsState.status !== 'live' && (
                      <p className="text-xs text-white/60 leading-relaxed">
                        Aucune parole disponible sur LRCLIB pour ce titre (probablement instrumental ou rare).
                      </p>
                    )}
                </div>
              )}

              {/* INTERACTIVE RATING /10 PANEL (ZION-7) */}
              {openTab === 'rate' && (
                <RatingPanel track={track} theme={theme} onSaved={onRatingSaved} />
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
