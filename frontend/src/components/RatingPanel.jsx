import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Heart, Minus, Plus } from 'lucide-react';
import { submitRating } from '../services/api';

const MOOD_LIST = ['Paix', 'Nuit', 'Solaire', 'Élévation', 'Méditatif', 'Énergie'];

export function RatingPanel({ track, theme, onSaved }) {
  const [score, setScore] = useState(track.note_moyenne != null ? Number(track.note_moyenne) : 8.5);
  const [coupDeCoeur, setCoupDeCoeur] = useState(Boolean(track.coup_de_coeur));
  const [selectedMoods, setSelectedMoods] = useState(track.moods || ['Paix']);
  const [journal, setJournal] = useState(track.journal_reflexion || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setScore(track.note_moyenne != null ? Number(track.note_moyenne) : 8.5);
    setCoupDeCoeur(Boolean(track.coup_de_coeur));
    setSelectedMoods(track.moods || ['Paix']);
    setJournal(track.journal_reflexion || '');
    setFeedback(null);
  }, [track.id]);

  const adjustScore = (delta) => {
    setScore((prev) => {
      const next = Math.round((prev + delta) * 2) / 2;
      return Math.max(0, Math.min(10, next));
    });
  };

  const toggleMood = (mood) => {
    setSelectedMoods((prev) =>
      prev.includes(mood) ? prev.filter((m) => m !== mood) : [...prev, mood]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const res = await submitRating({
      track_id: track.id,
      score_sur_10: score,
      coup_de_coeur: coupDeCoeur,
      journal_reflexion: journal.trim() || null,
      moods: selectedMoods,
    });

    setSaving(false);
    setFeedback(
      res.savedOnline
        ? 'Note enregistrée dans MySQL · Sanctuaire mis à jour'
        : 'Note enregistrée localement (prête pour l’API Docker)'
    );

    if (onSaved) {
      onSaved({
        trackId: track.id,
        score_sur_10: score,
        coup_de_coeur: coupDeCoeur,
        moods: selectedMoods,
        journal_reflexion: journal.trim() || null,
      });
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {/* Jauge tactile 0 -> 10 (pas de 0.5) */}
      <div className="p-4 rounded-[24px] bg-white/[0.06] space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-white/65">Ta note ZION</div>
            <div className="text-[11px] text-white/45">Pas précis de 0.5 point</div>
          </div>
          <motion.div
            key={score}
            initial={{ scale: 0.92, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            className="zion-title text-3xl font-mono"
            style={{ color: theme.accent }}
          >
            {score.toFixed(1)}
            <span className="text-sm text-white/45 font-semibold"> / 10</span>
          </motion.div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => adjustScore(-0.5)}
            aria-label="Diminuer de 0.5"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <input
            type="range"
            min="0"
            max="10"
            step="0.5"
            value={score}
            onChange={(e) => setScore(parseFloat(e.target.value))}
            aria-label="Jauge de notation sur 10"
            className="flex-1 h-2 cursor-pointer"
            style={{ accentColor: theme.accent }}
          />

          <button
            type="button"
            onClick={() => adjustScore(0.5)}
            aria-label="Augmenter de 0.5"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Coup de cœur toggle */}
        <button
          type="button"
          onClick={() => setCoupDeCoeur((v) => !v)}
          className="w-full py-2 px-3.5 rounded-full text-xs font-semibold flex items-center justify-center gap-2 transition"
          style={{
            background: coupDeCoeur ? theme.pillBg : 'rgba(255,255,255,0.06)',
            color: coupDeCoeur ? theme.pillText : 'rgba(255,255,255,0.7)',
          }}
        >
          <Heart className={`w-3.5 h-3.5 ${coupDeCoeur ? 'fill-current' : ''}`} />
          {coupDeCoeur ? 'Coup de cœur du Sanctuaire' : 'Marquer comme Coup de cœur'}
        </button>
      </div>

      {/* Pastilles de Moods animées */}
      <div className="p-4 rounded-[24px] bg-white/[0.06] space-y-2.5">
        <div className="text-xs font-semibold text-white/65">Vibrations / Moods</div>
        <div className="flex flex-wrap gap-2">
          {MOOD_LIST.map((mood) => {
            const active = selectedMoods.includes(mood);
            return (
              <motion.button
                key={mood}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => toggleMood(mood)}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold transition"
                style={{
                  background: active ? theme.pillBg : 'rgba(255,255,255,0.08)',
                  color: active ? theme.pillText : 'rgba(255,255,255,0.72)',
                }}
              >
                {mood}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Réflexion personnelle (harmonisée sans bordure dure) */}
      <div className="p-4 rounded-[24px] bg-white/[0.06] space-y-2">
        <label htmlFor="zion-journal" className="block text-xs font-semibold text-white/65">
          Ce que cette écoute m&apos;inspire
        </label>
        <textarea
          id="zion-journal"
          rows={3}
          value={journal}
          onChange={(e) => setJournal(e.target.value)}
          placeholder="Ambiance, instruments, souvenir, état d'esprit…"
          className="w-full bg-transparent text-xs leading-relaxed text-white placeholder:text-white/35 outline-none resize-none"
        />
      </div>

      {/* Bouton de sauvegarde + confirmation douce */}
      <motion.button
        type="submit"
        disabled={saving}
        whileHover={{ scale: 1.015 }}
        whileTap={{ scale: 0.97 }}
        className="w-full py-3 rounded-full text-xs font-bold text-white shadow-lg transition disabled:opacity-60"
        style={{ background: theme.accent }}
      >
        {saving ? 'Enregistrement…' : 'Enregistrer dans le Sanctuaire'}
      </motion.button>

      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="p-3 rounded-2xl bg-emerald-500/15 text-emerald-200 text-xs font-medium flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}
