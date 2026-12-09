import { useCallback, useEffect, useRef, useState } from 'react';
import { resolveYouTubeTrack } from '../services/api';
import { lookupAudiusStream } from '../services/enrichment';
import { useYouTubePlayer } from './useYouTubePlayer';

export const EQ_PRESETS = {
  neutral: { label: 'Studio Neutre', low: 0, mid: 0, high: 0 },
  warm_jazz: { label: 'Warm Jazz Club', low: 3.5, mid: 1.5, high: -1.5 },
  late_night: { label: 'Late Night Bass', low: 5.5, mid: -1.0, high: 1.0 },
};

const IDLE_BARS = [0.22, 0.38, 0.55, 0.42, 0.68, 0.5, 0.78, 0.62, 0.48, 0.72, 0.44, 0.3];

/**
 * Calcul du volume effectif avec fondu sonore doux Auto-Mix V2 :
 * - fondu de sortie progressif sur les 5 dernières secondes d'un titre intégral
 * - fondu d'entrée progressif sur les 1,8 premières secondes en mode Auto-Mix
 */
function computeEffectiveVolume(baseVolume, isPlaying, isLive, currentTime, duration, autoMixActive) {
  if (!isPlaying || isLive || duration <= 45) {
    return baseVolume;
  }

  let factor = 1;
  const remaining = duration - currentTime;
  if (remaining > 0 && remaining <= 5) {
    factor = Math.min(factor, Math.max(0.15, remaining / 5));
  }
  if (autoMixActive && currentTime >= 0 && currentTime < 1.8) {
    factor = Math.min(factor, 0.25 + 0.75 * (currentTime / 1.8));
  }

  return Math.max(0, Math.min(100, Math.round(baseVolume * factor)));
}

/**
 * Moteur audio multi-sources ZION V2 :
 * 1. Fichiers locaux Lossless (`local_lossless`) : HTML5 <audio> + Web Audio EQ 3 bandes + FFT réel
 * 2. Radios FLAC Live (`live_flac`) : HTML5 <audio> + Web Audio EQ 3 bandes + FFT réel
 * 3. Audius 320 kbps (`audius_320`) : HTML5 <audio> + Web Audio EQ 3 bandes + FFT réel
 * 4. Catalogue mondial YouTube vérifié /embed/ (`youtube_full`) : YouTube IFrame API intégral
 * 5. Repli gracieux (`preview_fallback`) si aucune source complète n'est intégrable
 */
export function useAudioEngine({
  track,
  queue = [],
  volume,
  eqPreset,
  autoMixActive = false,
  onEnded,
  ytContainerId,
}) {
  const isLive = Boolean(track?.is_live);
  const isLocalFile = Boolean(track?.is_local_file);
  const directHtml5Url =
    isLive || isLocalFile ? track?.stream_url || track?.source_url || null : null;

  const trackId = track?.id ?? null;
  const trackArtist = track?.artiste ?? '';
  const trackTitle = track?.titre ?? '';
  const trackDeezerId = track?.deezer_id ?? null;
  const trackYoutubeId = track?.youtube_video_id ?? null;

  const trackRef = useRef(track);
  trackRef.current = track;

  const audioRef = useRef(null);
  const ctxRef = useRef(null);
  const analyserRef = useRef(null);
  const filtersRef = useRef(null);
  const rafRef = useRef(null);
  const onEndedRef = useRef(onEnded);
  const shouldAutoPlayRef = useRef(false);
  const loadedHtml5UrlRef = useRef(null);
  const resolvedTrackKeyRef = useRef(null);
  const resolveReqIdRef = useRef(0);
  const freshRetriedForTrackRef = useRef(null);
  const eqPresetRef = useRef(eqPreset);
  eqPresetRef.current = eqPreset;
  const audiusStreamUrlRef = useRef(null);
  const pendingYtCandidatesRef = useRef([]);
  const ytLoadCandidatesRef = useRef(null);

  const [html5IsPlaying, setHtml5IsPlaying] = useState(false);
  const [html5IsBuffering, setHtml5IsBuffering] = useState(false);
  const [html5CurrentTime, setHtml5CurrentTime] = useState(0);
  const [html5Duration, setHtml5Duration] = useState(0);
  const [html5Error, setHtml5Error] = useState(null);

  const [audiusStreamUrl, setAudiusStreamUrl] = useState(null);
  const [usingPreviewFallback, setUsingPreviewFallback] = useState(false);
  const [serverOffline, setServerOffline] = useState(false);
  const [resolvingSource, setResolvingSource] = useState(false);
  const [resolveError, setResolveError] = useState(null);
  const [retryTrigger, setRetryTrigger] = useState(0);
  const [levels, setLevels] = useState(IDLE_BARS.map((v) => v * 0.45));

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  const handleYtEnded = useCallback(() => {
    shouldAutoPlayRef.current = true;
    if (onEndedRef.current) onEndedRef.current();
  }, []);

  const ytProbeHook = useYouTubePlayer({
    containerId: ytContainerId,
    volume,
    onEnded: handleYtEnded,
  });

  const {
    isPlaying: ytIsPlaying,
    isBuffering: ytIsBuffering,
    currentTime: ytCurrentTime,
    duration: ytDuration,
    error: ytError,
    activeVideoId: ytActiveVideoId,
    loadCandidates: ytLoadCandidates,
    play: ytPlay,
    pause: ytPause,
    stop: ytStop,
    seekTo: ytSeekTo,
  } = ytProbeHook;

  const useHtml5Engine = isLive || isLocalFile || Boolean(audiusStreamUrl) || usingPreviewFallback;
  const isPlaying = useHtml5Engine ? html5IsPlaying : ytIsPlaying;
  const isBuffering = useHtml5Engine ? html5IsBuffering : resolvingSource || ytIsBuffering;
  const currentTime = useHtml5Engine ? html5CurrentTime : ytCurrentTime;
  const duration = useHtml5Engine
    ? html5Duration > 0
      ? html5Duration
      : track?.duree_secondes || 0
    : ytDuration > 0
      ? ytDuration
      : track?.duree_secondes || 0;
  const offlineNotice =
    serverOffline && usingPreviewFallback
      ? 'Serveur local arrêté : lance Lancer-ZION.bat pour écouter les titres en intégral.'
      : null;
  const audioError = useHtml5Engine ? html5Error || offlineNotice : resolveError || ytError;

  const effectiveVolume = computeEffectiveVolume(
    volume,
    isPlaying,
    isLive,
    currentTime,
    duration,
    autoMixActive
  );

  // Réapplique le volume lissé (fondu Auto-Mix) sur les deux moteurs
  useYouTubePlayerVolumeSync(ytProbeHook, !useHtml5Engine, effectiveVolume);
  audiusStreamUrlRef.current = audiusStreamUrl;
  ytLoadCandidatesRef.current = ytLoadCandidates;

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

        const preset = EQ_PRESETS[eqPresetRef.current] || EQ_PRESETS.warm_jazz;
        low.gain.value = preset.low;
        mid.gain.value = preset.mid;
        high.gain.value = preset.high;
      } catch {
        // Fallback lecture native si AudioContext bloqué
      }
    },
    []
  );

  const startHtml5Playback = useCallback(async () => {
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
      setHtml5IsBuffering(true);
      setHtml5Error(null);
      await el.play();
    } catch {
      setHtml5IsBuffering(false);
      setHtml5IsPlaying(false);
      setHtml5Error('Clique sur Lecture pour démarrer l’audio dans le navigateur.');
    }
  }, [ensureWebAudio]);

  // Élément <audio> HTML5 unique (fichiers locaux, radios FLAC, Audius 320 kbps, repli aperçu)
  useEffect(() => {
    const el = new Audio();
    el.preload = 'metadata';
    el.crossOrigin = 'anonymous';
    audioRef.current = el;

    const handleTime = () => setHtml5CurrentTime(el.currentTime || 0);
    const handleMeta = () => {
      setHtml5Duration(Number.isFinite(el.duration) ? el.duration : 0);
      setHtml5IsBuffering(false);
    };
    const handleWaiting = () => setHtml5IsBuffering(true);
    const handlePlaying = () => {
      setHtml5IsPlaying(true);
      setHtml5IsBuffering(false);
      setHtml5Error(null);
    };
    const handlePause = () => setHtml5IsPlaying(false);
    const handleEnded = () => {
      setHtml5IsPlaying(false);
      shouldAutoPlayRef.current = true;
      if (onEndedRef.current) onEndedRef.current();
    };
    const handleError = () => {
      setHtml5IsBuffering(false);
      setHtml5IsPlaying(false);
      if (audiusStreamUrlRef.current && pendingYtCandidatesRef.current.length > 0 && ytLoadCandidatesRef.current) {
        setAudiusStreamUrl(null);
        setHtml5Error(null);
        ytLoadCandidatesRef.current(pendingYtCandidatesRef.current, true);
        return;
      }
      if (el.getAttribute('src')) {
        setHtml5Error('Flux audio indisponible sur ce réseau.');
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

  // Synchronise le volume HTML5 (avec fondu Auto-Mix V2) et le preset EQ 3 bandes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = Math.max(0, Math.min(1, effectiveVolume / 100));
    }
  }, [effectiveVolume]);

  useEffect(() => {
    const filters = filtersRef.current;
    const preset = EQ_PRESETS[eqPreset] || EQ_PRESETS.warm_jazz;
    if (!filters) return;
    filters.low.gain.value = preset.low;
    filters.mid.gain.value = preset.mid;
    filters.high.gain.value = preset.high;
  }, [eqPreset]);

  // Orchestrateur multi-sources au changement de piste
  useEffect(() => {
    const el = audioRef.current;

    if (isLive || isLocalFile) {
      resolveReqIdRef.current += 1;
      resolvedTrackKeyRef.current = null;
      freshRetriedForTrackRef.current = null;
      pendingYtCandidatesRef.current = [];
      setResolvingSource(false);
      setResolveError(null);
      setAudiusStreamUrl(null);
      setUsingPreviewFallback(false);
      ytStop();

      if (!el) return;
      if (loadedHtml5UrlRef.current === directHtml5Url) {
        if (shouldAutoPlayRef.current) {
          shouldAutoPlayRef.current = false;
          startHtml5Playback();
        }
        return;
      }

      loadedHtml5UrlRef.current = directHtml5Url;
      setHtml5Error(null);
      setHtml5CurrentTime(0);
      setHtml5Duration(0);

      if (!directHtml5Url) {
        el.pause();
        el.removeAttribute('src');
        setHtml5IsPlaying(false);
        return;
      }

      // Les fichiers locaux blob: ne nécessitent pas crossOrigin
      if (directHtml5Url.startsWith('blob:')) {
        el.removeAttribute('crossorigin');
      } else {
        el.crossOrigin = 'anonymous';
      }
      el.src = directHtml5Url;
      el.load();

      if (shouldAutoPlayRef.current) {
        shouldAutoPlayRef.current = false;
        startHtml5Playback();
      }
      return;
    }

    // Coupe l'éventuel flux HTML5 précédent avant de résoudre le titre catalogue
    if (el && loadedHtml5UrlRef.current) {
      loadedHtml5UrlRef.current = null;
      el.pause();
      el.removeAttribute('src');
      el.load();
      setHtml5IsPlaying(false);
      setHtml5IsBuffering(false);
    }

    if (!trackId) return;
    const trackKey = `${trackId}::${trackArtist}::${trackTitle}::${trackYoutubeId || ''}`;
    if (resolvedTrackKeyRef.current === trackKey) return;
    resolvedTrackKeyRef.current = trackKey;
    freshRetriedForTrackRef.current = null;

    const reqId = ++resolveReqIdRef.current;
    const autoPlayRequested = shouldAutoPlayRef.current;
    shouldAutoPlayRef.current = false;

    pendingYtCandidatesRef.current = [];
    setResolveError(null);
    setAudiusStreamUrl(null);
    setUsingPreviewFallback(false);
    setServerOffline(false);
    setResolvingSource(true);

    const snapshot = trackRef.current || {
      id: trackId,
      artiste: trackArtist,
      titre: trackTitle,
      deezer_id: trackDeezerId,
      youtube_video_id: trackYoutubeId,
    };

    const activateHtml5Stream = (url, isFallbackPreview = false, autoPlayFlag = false) => {
      if (!el || !url) return false;
      ytStop();
      setAudiusStreamUrl(isFallbackPreview ? null : url);
      setUsingPreviewFallback(isFallbackPreview);
      setResolveError(null);
      loadedHtml5UrlRef.current = url;
      el.crossOrigin = 'anonymous';
      el.src = url;
      el.load();
      if (autoPlayFlag) {
        startHtml5Playback();
      }
      return true;
    };

    Promise.all([lookupAudiusStream(snapshot), resolveYouTubeTrack(snapshot)])
      .then(([audiusMatch, ytResolved]) => {
        if (reqId !== resolveReqIdRef.current) return;
        setResolvingSource(false);

        const shouldPlayNow = autoPlayRequested || shouldAutoPlayRef.current;
        shouldAutoPlayRef.current = false;

        const candidates = ytResolved?.candidates?.length
          ? ytResolved.candidates
          : ytResolved?.video_id
            ? [ytResolved.video_id]
            : [];
        pendingYtCandidatesRef.current = candidates;

        // Priorité Hi-Fi : si le morceau studio exact existe sur Audius 320 kbps, on l'utilise en HTML5 + EQ
        if (audiusMatch?.streamUrl && el) {
          activateHtml5Stream(audiusMatch.streamUrl, false, shouldPlayNow);
          return;
        }

        if (candidates.length === 0) {
          resolvedTrackKeyRef.current = null;
          ytStop();
          const isOffline = Boolean(ytResolved?.server_offline);
          setServerOffline(isOffline);
          const previewUrl = trackRef.current?.preview_url || null;
          if (!activateHtml5Stream(previewUrl, true, shouldPlayNow)) {
            setResolveError(
              isOffline
                ? 'Serveur local arrêté : lance Lancer-ZION.bat pour l’audio intégral.'
                : 'Impossible de résoudre le flux intégral pour ce morceau.'
            );
          }
          return;
        }

        ytLoadCandidates(candidates, shouldPlayNow);
      })
      .catch(() => {
        if (reqId !== resolveReqIdRef.current) return;
        resolvedTrackKeyRef.current = null;
        setResolvingSource(false);
        ytStop();
        const shouldPlayNow = autoPlayRequested || shouldAutoPlayRef.current;
        shouldAutoPlayRef.current = false;
        const previewUrl = trackRef.current?.preview_url || null;
        if (!activateHtml5Stream(previewUrl, true, shouldPlayNow)) {
          setResolveError('Erreur lors de la résolution du flux intégral.');
        }
      });
  }, [
    trackId,
    trackArtist,
    trackTitle,
    trackDeezerId,
    trackYoutubeId,
    isLive,
    isLocalFile,
    directHtml5Url,
    startHtml5Playback,
    ytLoadCandidates,
    ytStop,
    retryTrigger,
  ]);

  // CodeRabbit PR #28 : si un ID YouTube figé/en cache échoue à la lecture, tente d'abord une résolution fraîche (?fresh=1),
  // puis seulement en dernier recours l'extrait Deezer si tout est bloqué.
  useEffect(() => {
    if (isLive || isLocalFile || Boolean(audiusStreamUrl) || usingPreviewFallback || !ytError) return;
    const currentSnap = trackRef.current;
    if (!currentSnap) return;

    const retryKey = `${currentSnap.id}::${currentSnap.titre}`;
    if (freshRetriedForTrackRef.current !== retryKey) {
      freshRetriedForTrackRef.current = retryKey;
      const reqId = ++resolveReqIdRef.current;
      setResolvingSource(true);

      resolveYouTubeTrack(currentSnap, { fresh: true })
        .then((freshRes) => {
          if (reqId !== resolveReqIdRef.current) return;
          setResolvingSource(false);
          const candidates = freshRes?.candidates?.length ? freshRes.candidates : [];
          if (candidates.length > 0) {
            ytLoadCandidates(candidates, true);
          } else if (currentSnap.preview_url && audioRef.current) {
            ytStop();
            setUsingPreviewFallback(true);
            loadedHtml5UrlRef.current = currentSnap.preview_url;
            audioRef.current.crossOrigin = 'anonymous';
            audioRef.current.src = currentSnap.preview_url;
            audioRef.current.load();
            startHtml5Playback();
          }
        })
        .catch(() => {
          if (reqId !== resolveReqIdRef.current) return;
          setResolvingSource(false);
        });
      return;
    }

    const previewUrl = currentSnap.preview_url || null;
    const el = audioRef.current;
    if (!previewUrl || !el) return;

    ytStop();
    setUsingPreviewFallback(true);
    setResolveError(null);
    loadedHtml5UrlRef.current = previewUrl;
    el.crossOrigin = 'anonymous';
    el.src = previewUrl;
    el.load();
    startHtml5Playback();
  }, [
    isLive,
    isLocalFile,
    audiusStreamUrl,
    usingPreviewFallback,
    ytError,
    ytLoadCandidates,
    ytStop,
    startHtml5Playback,
  ]);

  // Pré-résolution silencieuse du morceau suivant dans la file
  useEffect(() => {
    if (!trackId || isLive || isLocalFile || !Array.isArray(queue) || queue.length < 2) return undefined;
    const idx = queue.findIndex((t) => t.id === trackId);
    if (idx === -1) return undefined;
    const nextTrack = queue[(idx + 1) % queue.length];
    if (!nextTrack || nextTrack.is_live || nextTrack.is_local_file || nextTrack.youtube_video_id) {
      return undefined;
    }

    const timer = setTimeout(() => {
      resolveYouTubeTrack(nextTrack).catch(() => {});
    }, 1500);

    return () => clearTimeout(timer);
  }, [trackId, isLive, isLocalFile, queue]);

  // Visualiseur FFT réel sur HTML5 (local, FLAC live, Audius), onde organique sur YouTube
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      setLevels(IDLE_BARS.map((v) => v * 0.45));
      return undefined;
    }

    const tick = (t) => {
      const analyser = useHtml5Engine ? analyserRef.current : null;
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
  }, [isPlaying, useHtml5Engine]);

  const togglePlay = useCallback(async () => {
    if (useHtml5Engine) {
      const el = audioRef.current;
      const targetUrl =
        directHtml5Url || audiusStreamUrl || trackRef.current?.preview_url || null;
      if (!el || !targetUrl) {
        setHtml5Error('Flux audio en cours de chargement…');
        return;
      }
      if (el.paused) {
        await startHtml5Playback();
      } else {
        el.pause();
      }
      return;
    }

    if (resolvingSource) {
      shouldAutoPlayRef.current = true;
      return;
    }

    if (!ytActiveVideoId) {
      resolvedTrackKeyRef.current = null;
      shouldAutoPlayRef.current = true;
      setRetryTrigger((v) => v + 1);
      return;
    }

    if (ytIsPlaying) {
      ytPause();
    } else {
      ytPlay();
    }
  }, [
    useHtml5Engine,
    directHtml5Url,
    audiusStreamUrl,
    startHtml5Playback,
    resolvingSource,
    ytActiveVideoId,
    ytIsPlaying,
    ytPause,
    ytPlay,
  ]);

  const seekToPercent = useCallback(
    (pct) => {
      if (isLive) return;
      if (useHtml5Engine) {
        const el = audioRef.current;
        if (el && Number.isFinite(el.duration) && el.duration > 0) {
          el.currentTime = Math.max(0, Math.min(el.duration, (pct / 100) * el.duration));
          setHtml5CurrentTime(el.currentTime);
        }
        return;
      }
      const total = ytDuration > 0 ? ytDuration : trackRef.current?.duree_secondes || 0;
      if (total <= 0) return;
      const target = Math.max(0, Math.min(total, (pct / 100) * total));
      ytSeekTo(target);
    },
    [isLive, useHtml5Engine, ytDuration, ytSeekTo]
  );

  const requestAutoPlay = useCallback(() => {
    shouldAutoPlayRef.current = true;
  }, []);

  const playbackMode = isLocalFile
    ? 'local_lossless'
    : isLive
      ? 'live_flac'
      : audiusStreamUrl
        ? 'audius_320'
        : usingPreviewFallback
          ? 'preview_fallback'
          : 'youtube_full';

  return {
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    levels,
    audioError,
    playbackMode,
    activeVideoId: useHtml5Engine ? null : ytActiveVideoId,
    togglePlay,
    seekToPercent,
    requestAutoPlay,
  };
}

/**
 * Synchronise le volume lissé (fondu Auto-Mix) sur le lecteur YouTube IFrame lorsqu'il est actif.
 */
function useYouTubePlayerVolumeSync(yt, isYtActive, targetVolume) {
  const prevVolRef = useRef(targetVolume);
  const { isReady, setVolume } = yt;
  useEffect(() => {
    if (!isYtActive || !isReady) return;
    if (prevVolRef.current === targetVolume) return;
    prevVolRef.current = targetVolume;
    setVolume(targetVolume);
  }, [isReady, isYtActive, targetVolume, setVolume]);
}
