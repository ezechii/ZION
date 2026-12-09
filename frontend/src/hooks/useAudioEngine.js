import { useCallback, useEffect, useRef, useState } from 'react';

export const EQ_PRESETS = {
  neutral: { label: 'Studio Neutre', low: 0, mid: 0, high: 0 },
  warm_jazz: { label: 'Warm Jazz Club', low: 3.5, mid: 1.5, high: -1.5 },
  late_night: { label: 'Late Night Bass', low: 5.5, mid: -1.0, high: 1.0 },
};

const IDLE_BARS = [0.22, 0.38, 0.55, 0.42, 0.68, 0.5, 0.78, 0.62, 0.48, 0.72, 0.44, 0.3];

/**
 * Moteur audio ZION :
 * - Instance <audio> unique (jamais recréée sur les re-rendus)
 * - Web Audio API EQ 3 bandes (Neutre / Warm Jazz Club / Late Night)
 * - AnalyserNode FFT temps réel pour le visualiseur discret
 */
export function useAudioEngine({ audioUrl, isLive, volume, eqPreset, onEnded }) {
  const audioRef = useRef(null);
  const ctxRef = useRef(null);
  const analyserRef = useRef(null);
  const filtersRef = useRef(null);
  const rafRef = useRef(null);
  const onEndedRef = useRef(onEnded);
  const shouldAutoPlayRef = useRef(false);
  const loadedUrlRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [levels, setLevels] = useState(IDLE_BARS.map((v) => v * 0.45));
  const [audioError, setAudioError] = useState(null);

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  const ensureWebAudio = useCallback((audioEl) => {
    if (ctxRef.current || !audioEl) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audioEl);

      const low = ctx.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.value = 180;

      const mid = ctx.createBiquadFilter();
      mid.type = 'peaking';
      mid.frequency.value = 1100;
      mid.Q.value = 1.0;

      const high = ctx.createBiquadFilter();
      high.type = 'highshelf';
      high.frequency.value = 6500;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.82;

      source.connect(low);
      low.connect(mid);
      mid.connect(high);
      high.connect(analyser);
      analyser.connect(ctx.destination);

      ctxRef.current = ctx;
      analyserRef.current = analyser;
      filtersRef.current = { low, mid, high };

      // Applique immédiatement le preset EQ courant
      const preset = EQ_PRESETS[eqPreset] || EQ_PRESETS.warm_jazz;
      low.gain.value = preset.low;
      mid.gain.value = preset.mid;
      high.gain.value = preset.high;
    } catch {
      // Fallback lecture native si AudioContext bloqué
    }
  }, [eqPreset]);

  const startPlayback = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !el.src) return;
    ensureWebAudio(el);
    if (ctxRef.current && ctxRef.current.state === 'suspended') {
      try {
        await ctxRef.current.resume();
      } catch {
        // Ignoré si pas encore dans un geste utilisateur
      }
    }
    try {
      setIsBuffering(true);
      setAudioError(null);
      await el.play();
    } catch {
      setIsBuffering(false);
      setIsPlaying(false);
      setAudioError('Clique sur Lecture pour démarrer l’audio dans le navigateur.');
    }
  }, [ensureWebAudio]);

  // Crée l'élément Audio UNE SEULE FOIS au montage
  useEffect(() => {
    const el = new Audio();
    el.preload = 'metadata';
    el.crossOrigin = 'anonymous';
    audioRef.current = el;

    const handleTime = () => setCurrentTime(el.currentTime || 0);
    const handleMeta = () => {
      setDuration(Number.isFinite(el.duration) ? el.duration : 0);
      setIsBuffering(false);
    };
    const handleWaiting = () => setIsBuffering(true);
    const handlePlaying = () => {
      setIsPlaying(true);
      setIsBuffering(false);
      setAudioError(null);
    };
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => {
      setIsPlaying(false);
      shouldAutoPlayRef.current = true;
      if (onEndedRef.current) onEndedRef.current();
    };
    const handleError = () => {
      setIsBuffering(false);
      setIsPlaying(false);
      if (el.getAttribute('src')) {
        setAudioError('Flux audio indisponible sur ce réseau.');
      }
    };

    el.addEventListener('timeupdate', handleTime);
    el.addEventListener('loadedmetadata', handleMeta);
    el.addEventListener('waiting', handleWaiting);
    el.addEventListener('playing', handlePlaying);
    el.addEventListener('pause', handlePause);
    el.addEventListener('ended', handleEnded);
    el.addEventListener('error', handleError);

    return () => {
      el.pause();
      el.removeAttribute('src');
      el.load();
      el.removeEventListener('timeupdate', handleTime);
      el.removeEventListener('loadedmetadata', handleMeta);
      el.removeEventListener('waiting', handleWaiting);
      el.removeEventListener('playing', handlePlaying);
      el.removeEventListener('pause', handlePause);
      el.removeEventListener('ended', handleEnded);
      el.removeEventListener('error', handleError);
    };
  }, []);

  // Met à jour la source audio uniquement lorsque l'URL change réellement
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (loadedUrlRef.current === audioUrl) return;
    loadedUrlRef.current = audioUrl;

    setAudioError(null);
    setCurrentTime(0);
    setDuration(0);

    if (!audioUrl) {
      el.pause();
      el.removeAttribute('src');
      setIsPlaying(false);
      return;
    }

    el.crossOrigin = 'anonymous';
    el.src = audioUrl;
    el.load();

    if (shouldAutoPlayRef.current) {
      shouldAutoPlayRef.current = false;
      startPlayback();
    }
  }, [audioUrl, startPlayback]);

  // Synchronise le volume
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = Math.max(0, Math.min(1, volume / 100));
    }
  }, [volume]);

  // Synchronise le preset EQ Web Audio
  useEffect(() => {
    const filters = filtersRef.current;
    const preset = EQ_PRESETS[eqPreset] || EQ_PRESETS.warm_jazz;
    if (!filters) return;
    filters.low.gain.value = preset.low;
    filters.mid.gain.value = preset.mid;
    filters.high.gain.value = preset.high;
  }, [eqPreset]);

  // Boucle de mise à jour du visualiseur FFT temps réel
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      setLevels(IDLE_BARS.map((v) => v * 0.45));
      return undefined;
    }

    const tick = (t) => {
      const analyser = analyserRef.current;
      if (analyser) {
        const bins = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(bins);
        const sum = bins.reduce((a, b) => a + b, 0);
        if (sum > 0) {
          const sampled = [];
          for (let i = 0; i < 12; i += 1) {
            sampled.push(Math.max(0.16, (bins[i + 1] || 0) / 255));
          }
          setLevels(sampled);
        } else {
          const wave = IDLE_BARS.map((base, idx) =>
            Math.max(0.18, Math.min(1, base * (0.65 + 0.35 * Math.sin(t / 240 + idx * 0.7))))
          );
          setLevels(wave);
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying]);

  const togglePlay = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !audioUrl) {
      setAudioError('Extrait audio en cours de chargement…');
      return;
    }

    if (el.paused) {
      await startPlayback();
    } else {
      el.pause();
    }
  }, [audioUrl, startPlayback]);

  // Permet de demander la lecture immédiate lorsqu'un morceau est cliqué
  const requestAutoPlay = useCallback(() => {
    shouldAutoPlayRef.current = true;
    const el = audioRef.current;
    if (el && el.src && loadedUrlRef.current === audioUrl && el.paused) {
      shouldAutoPlayRef.current = false;
      startPlayback();
    }
  }, [audioUrl, startPlayback]);

  const seekToPercent = useCallback((pct) => {
    const el = audioRef.current;
    if (!el || !duration || isLive) return;
    el.currentTime = (pct / 100) * duration;
  }, [duration, isLive]);

  return {
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    levels,
    audioError,
    togglePlay,
    requestAutoPlay,
    seekToPercent,
  };
}
