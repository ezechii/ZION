import { useCallback, useEffect, useRef, useState } from 'react';
import { resolveYouTubeTrack } from '../services/api';
import { useYouTubePlayer } from './useYouTubePlayer';

export const EQ_PRESETS = {
  neutral: { label: 'Studio Neutre', low: 0, mid: 0, high: 0 },
  warm_jazz: { label: 'Warm Jazz Club', low: 3.5, mid: 1.5, high: -1.5 },
  late_night: { label: 'Late Night Bass', low: 5.5, mid: -1.0, high: 1.0 },
};

const IDLE_BARS = [0.22, 0.38, 0.55, 0.42, 0.68, 0.5, 0.78, 0.62, 0.48, 0.72, 0.44, 0.3];

/**
 * Moteur audio hybride ZION V2 :
 * - Flux directs (`is_live` / radios FLAC) : HTML5 <audio> + Web Audio EQ 3 bandes + FFT réel
 * - Morceaux du catalogue (Sanctuaire & catalogue mondial Deezer) : YouTube IFrame API intégral
 */
export function useAudioEngine({ track, queue = [], volume, eqPreset, onEnded, ytContainerId }) {
  const isLive = Boolean(track?.is_live);
  const liveUrl = isLive ? track?.stream_url || track?.source_url || null : null;

  const audioRef = useRef(null);
  const ctxRef = useRef(null);
  const analyserRef = useRef(null);
  const filtersRef = useRef(null);
  const rafRef = useRef(null);
  const onEndedRef = useRef(onEnded);
  const shouldAutoPlayRef = useRef(false);
  const loadedLiveUrlRef = useRef(null);
  const resolvedTrackKeyRef = useRef(null);

  const [liveIsPlaying, setLiveIsPlaying] = useState(false);
  const [liveIsBuffering, setLiveIsBuffering] = useState(false);
  const [liveCurrentTime, setLiveCurrentTime] = useState(0);
  const [liveDuration, setLiveDuration] = useState(0);
  const [liveError, setLiveError] = useState(null);

  const [resolvingYt, setResolvingYt] = useState(false);
  const [resolveError, setResolveError] = useState(null);
  const [levels, setLevels] = useState(IDLE_BARS.map((v) => v * 0.45));

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  const handleYtEnded = useCallback(() => {
    shouldAutoPlayRef.current = true;
    if (onEndedRef.current) onEndedRef.current();
  }, []);

  const yt = useYouTubePlayer({
    containerId: ytContainerId,
    volume,
    onEnded: handleYtEnded,
  });

  const ensureWebAudio = useCallback(
    (audioEl) => {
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

        const preset = EQ_PRESETS[eqPreset] || EQ_PRESETS.warm_jazz;
        low.gain.value = preset.low;
        mid.gain.value = preset.mid;
        high.gain.value = preset.high;
      } catch {
        // Fallback lecture native si AudioContext bloqué
      }
    },
    [eqPreset]
  );

  const startLivePlayback = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !el.src) return;
    ensureWebAudio(el);
    if (ctxRef.current && ctxRef.current.state === 'suspended') {
      try {
        await ctxRef.current.resume();
      } catch {
        // Ignoré hors geste utilisateur
      }
    }
    try {
      setLiveIsBuffering(true);
      setLiveError(null);
      await el.play();
    } catch {
      setLiveIsBuffering(false);
      setLiveIsPlaying(false);
      setLiveError('Clique sur Lecture pour démarrer le flux direct.');
    }
  }, [ensureWebAudio]);

  // Crée l'élément <audio> HTML5 UNE SEULE FOIS au montage (pour les radios FLAC)
  useEffect(() => {
    const el = new Audio();
    el.preload = 'metadata';
    el.crossOrigin = 'anonymous';
    audioRef.current = el;

    const handleTime = () => setLiveCurrentTime(el.currentTime || 0);
    const handleMeta = () => {
      setLiveDuration(Number.isFinite(el.duration) ? el.duration : 0);
      setLiveIsBuffering(false);
    };
    const handleWaiting = () => setLiveIsBuffering(true);
    const handlePlaying = () => {
      setLiveIsPlaying(true);
      setLiveIsBuffering(false);
      setLiveError(null);
    };
    const handlePause = () => setLiveIsPlaying(false);
    const handleEnded = () => {
      setLiveIsPlaying(false);
      shouldAutoPlayRef.current = true;
      if (onEndedRef.current) onEndedRef.current();
    };
    const handleError = () => {
      setLiveIsBuffering(false);
      setLiveIsPlaying(false);
      if (el.getAttribute('src')) {
        setLiveError('Flux radio indisponible sur ce réseau.');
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

  // Synchronise volume et EQ sur le moteur HTML5 Live
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = Math.max(0, Math.min(1, volume / 100));
    }
  }, [volume]);

  useEffect(() => {
    const filters = filtersRef.current;
    const preset = EQ_PRESETS[eqPreset] || EQ_PRESETS.warm_jazz;
    if (!filters) return;
    filters.low.gain.value = preset.low;
    filters.mid.gain.value = preset.mid;
    filters.high.gain.value = preset.high;
  }, [eqPreset]);

  // Bascule propre entre moteur Live FLAC et moteur YouTube Intégral lors du changement de morceau
  useEffect(() => {
    const el = audioRef.current;

    if (isLive) {
      resolvedTrackKeyRef.current = null;
      setResolvingYt(false);
      setResolveError(null);
      yt.stop();

      if (!el) return;
      if (loadedLiveUrlRef.current === liveUrl) return;
      loadedLiveUrlRef.current = liveUrl;
      setLiveError(null);
      setLiveCurrentTime(0);
      setLiveDuration(0);

      if (!liveUrl) {
        el.pause();
        el.removeAttribute('src');
        setLiveIsPlaying(false);
        return;
      }

      el.crossOrigin = 'anonymous';
      el.src = liveUrl;
      el.load();

      if (shouldAutoPlayRef.current) {
        shouldAutoPlayRef.current = false;
        startLivePlayback();
      }
      return;
    }

    // Mode morceau intégral YouTube : coupe impérativement le lecteur HTML5 Live
    if (el && loadedLiveUrlRef.current) {
      loadedLiveUrlRef.current = null;
      el.pause();
      el.removeAttribute('src');
      el.load();
      setLiveIsPlaying(false);
      setLiveIsBuffering(false);
    }

    if (!track) return;
    const trackKey = `${track.id}::${track.artiste}::${track.titre}`;
    if (resolvedTrackKeyRef.current === trackKey) return;
    resolvedTrackKeyRef.current = trackKey;

    let cancelled = false;
    const autoPlayRequested = shouldAutoPlayRef.current;
    shouldAutoPlayRef.current = false;

    setResolveError(null);
    setResolvingYt(true);

    resolveYouTubeTrack(track).then((resolved) => {
      if (cancelled) return;
      setResolvingYt(false);
      const candidates = resolved?.candidates?.length
        ? resolved.candidates
        : resolved?.video_id
          ? [resolved.video_id]
          : [];

      if (candidates.length === 0) {
        yt.stop();
        setResolveError('Impossible de résoudre le flux intégral pour ce morceau.');
        return;
      }

      yt.loadCandidates(candidates, autoPlayRequested);
    });

    return () => {
      cancelled = true;
    };
  }, [track, isLive, liveUrl, startLivePlayback, yt]);

  // Pré-résolution silencieuse du morceau suivant dans la file pour un enchaînement instantané
  useEffect(() => {
    if (!track || isLive || !Array.isArray(queue) || queue.length < 2) return undefined;
    const idx = queue.findIndex((t) => t.id === track.id);
    if (idx === -1) return undefined;
    const nextTrack = queue[(idx + 1) % queue.length];
    if (!nextTrack || nextTrack.is_live || nextTrack.youtube_video_id) return undefined;

    const timer = setTimeout(() => {
      resolveYouTubeTrack(nextTrack).catch(() => {});
    }, 1500);

    return () => clearTimeout(timer);
  }, [track, isLive, queue]);

  const isPlaying = isLive ? liveIsPlaying : yt.isPlaying;
  const isBuffering = isLive ? liveIsBuffering : resolvingYt || yt.isBuffering;
  const currentTime = isLive ? liveCurrentTime : yt.currentTime;
  const duration = isLive ? liveDuration : yt.duration > 0 ? yt.duration : track?.duree_secondes || 0;
  const audioError = isLive ? liveError : resolveError || yt.error;

  // Visualiseur FFT réel sur Live FLAC, onde organique douce sur YouTube Intégral
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      setLevels(IDLE_BARS.map((v) => v * 0.45));
      return undefined;
    }

    const tick = (t) => {
      const analyser = isLive ? analyserRef.current : null;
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
          rafRef.current = requestAnimationFrame(tick);
          return;
        }
      }

      const wave = IDLE_BARS.map((base, idx) =>
        Math.max(0.18, Math.min(1, base * (0.62 + 0.38 * Math.sin(t / 220 + idx * 0.65))))
      );
      setLevels(wave);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, isLive]);

  const togglePlay = useCallback(async () => {
    if (isLive) {
      const el = audioRef.current;
      if (!el || !liveUrl) {
        setLiveError('Flux radio en cours de chargement…');
        return;
      }
      if (el.paused) {
        await startLivePlayback();
      } else {
        el.pause();
      }
      return;
    }

    if (resolvingYt) {
      shouldAutoPlayRef.current = true;
      return;
    }

    if (yt.isPlaying) {
      yt.pause();
    } else {
      yt.play();
    }
  }, [isLive, liveUrl, startLivePlayback, resolvingYt, yt]);

  const seekToPercent = useCallback(
    (pct) => {
      if (isLive) return;
      const total = yt.duration > 0 ? yt.duration : track?.duree_secondes || 0;
      if (total <= 0) return;
      const target = Math.max(0, Math.min(total, (pct / 100) * total));
      yt.seekTo(target);
    },
    [isLive, yt, track]
  );

  const requestAutoPlay = useCallback(() => {
    shouldAutoPlayRef.current = true;
  }, []);

  return {
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    levels,
    audioError,
    playbackMode: isLive ? 'live_flac' : 'youtube_full',
    activeVideoId: isLive ? null : yt.activeVideoId,
    togglePlay,
    seekToPercent,
    requestAutoPlay,
  };
}
