import { useCallback, useEffect, useRef, useState } from 'react';

let ytApiPromise = null;

function loadYouTubeIframeApi() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve, reject) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevCallback === 'function') prevCallback();
      if (window.YT && window.YT.Player) {
        resolve(window.YT);
      } else {
        reject(new Error('YouTube IFrame API indisponible.'));
      }
    };

    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => {
        tag.remove();
        window.onYouTubeIframeAPIReady = prevCallback;
        ytApiPromise = null;
        reject(new Error('Impossible de charger YouTube IFrame API.'));
      };
      document.head.appendChild(tag);
    }
  });

  return ytApiPromise;
}

/**
 * Pilote un lecteur officiel YouTube IFrame API persistant en arrière-plan
 * pour la lecture intégrale des morceaux (avec bascule automatique sur candidats suivants).
 */
export function useYouTubePlayer({ containerId, volume, onEnded }) {
  const playerRef = useRef(null);
  const readyRef = useRef(false);
  const volumeRef = useRef(volume);
  const onEndedRef = useRef(onEnded);
  const candidatesRef = useRef([]);
  const candidateIdxRef = useRef(0);
  const pendingLoadRef = useRef(null);
  const pollRef = useRef(null);
  const kickTimerRef = useRef(null);
  const suppressEndedRef = useRef(false);

  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(null);
  const [activeVideoId, setActiveVideoId] = useState(null);

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  useEffect(() => {
    volumeRef.current = volume;
    if (readyRef.current && playerRef.current && typeof playerRef.current.setVolume === 'function') {
      try {
        playerRef.current.setVolume(Math.max(0, Math.min(100, Math.round(volume))));
      } catch {
        // Ignore if player is resetting
      }
    }
  }, [volume]);

  const applyLoad = useCallback((videoId, autoPlay) => {
    const player = playerRef.current;
    if (!player || !readyRef.current || !videoId) return;

    if (kickTimerRef.current) {
      clearTimeout(kickTimerRef.current);
      kickTimerRef.current = null;
    }
    suppressEndedRef.current = false;

    setActiveVideoId(videoId);
    setError(null);
    setCurrentTime(0);
    setDuration(0);

    try {
      player.setVolume(Math.max(0, Math.min(100, Math.round(volumeRef.current))));
      if (autoPlay) {
        setIsBuffering(true);
        player.loadVideoById({ videoId, startSeconds: 0 });
        kickTimerRef.current = setTimeout(() => {
          kickTimerRef.current = null;
          const p = playerRef.current;
          if (!p || !readyRef.current) return;
          try {
            const st = p.getPlayerState?.();
            if (st === -1 || st === 5) {
              p.playVideo();
            }
          } catch {
            // Ignore transient state errors
          }
        }, 1400);
      } else {
        setIsBuffering(false);
        player.cueVideoById({ videoId, startSeconds: 0 });
      }
    } catch {
      setIsBuffering(false);
    }
  }, []);

  useEffect(() => {
    let disposed = false;

    loadYouTubeIframeApi()
      .then((YT) => {
        if (disposed) return;
        const host = document.getElementById(containerId);
        if (!host) return;

        const player = new YT.Player(containerId, {
          height: '200',
          width: '200',
          playerVars: {
            autoplay: 0,
            controls: 1,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (ev) => {
              if (disposed) return;
              readyRef.current = true;
              setIsReady(true);
              try {
                ev.target.setVolume(Math.max(0, Math.min(100, Math.round(volumeRef.current))));
              } catch {
                // Ignore
              }
              if (pendingLoadRef.current) {
                const { videoId, autoPlay } = pendingLoadRef.current;
                pendingLoadRef.current = null;
                applyLoad(videoId, autoPlay);
              }
            },
            onStateChange: (ev) => {
              if (disposed) return;
              const state = ev.data;
              if (
                kickTimerRef.current &&
                (state === YT.PlayerState.PLAYING ||
                  state === YT.PlayerState.PAUSED ||
                  state === YT.PlayerState.ENDED)
              ) {
                clearTimeout(kickTimerRef.current);
                kickTimerRef.current = null;
              }
              if (state === YT.PlayerState.PLAYING) {
                setIsPlaying(true);
                setIsBuffering(false);
                setError(null);
                const dur = Number(ev.target.getDuration?.() || 0);
                if (dur > 0) setDuration(dur);
              } else if (state === YT.PlayerState.BUFFERING) {
                setIsBuffering(true);
              } else if (state === YT.PlayerState.PAUSED) {
                setIsPlaying(false);
                setIsBuffering(false);
              } else if (state === YT.PlayerState.CUED) {
                setIsPlaying(false);
                setIsBuffering(false);
                const dur = Number(ev.target.getDuration?.() || 0);
                if (dur > 0) setDuration(dur);
              } else if (state === YT.PlayerState.ENDED) {
                setIsPlaying(false);
                setIsBuffering(false);
                if (suppressEndedRef.current) {
                  suppressEndedRef.current = false;
                } else if (onEndedRef.current) {
                  onEndedRef.current();
                }
              }
            },
            onAutoplayBlocked: () => {
              if (disposed) return;
              setIsPlaying(false);
              setIsBuffering(false);
            },
            onError: () => {
              if (disposed) return;
              const nextIdx = candidateIdxRef.current + 1;
              if (nextIdx < candidatesRef.current.length) {
                candidateIdxRef.current = nextIdx;
                applyLoad(candidatesRef.current[nextIdx], true);
              } else {
                setIsPlaying(false);
                setIsBuffering(false);
                setError('Flux YouTube indisponible ou bloqué sur ce morceau.');
              }
            },
          },
        });

        playerRef.current = player;
      })
      .catch(() => {
        if (!disposed) {
          setError('SDK YouTube IFrame bloqué sur ce réseau.');
        }
      });

    return () => {
      disposed = true;
      readyRef.current = false;
      if (pollRef.current) clearInterval(pollRef.current);
      if (kickTimerRef.current) {
        clearTimeout(kickTimerRef.current);
        kickTimerRef.current = null;
      }
      if (playerRef.current && typeof playerRef.current.destroy === 'function') {
        try {
          playerRef.current.destroy();
        } catch {
          // Ignore destroy errors
        }
      }
      playerRef.current = null;
    };
  }, [containerId, applyLoad]);

  // Suivi temps réel de la position et de la durée réelle du morceau complet
  useEffect(() => {
    if (!isPlaying) {
      if (pollRef.current) clearInterval(pollRef.current);
      return undefined;
    }

    pollRef.current = setInterval(() => {
      const player = playerRef.current;
      if (!player || !readyRef.current) return;
      try {
        const cur = Number(player.getCurrentTime?.() || 0);
        const dur = Number(player.getDuration?.() || 0);
        if (Number.isFinite(cur)) setCurrentTime(cur);
        if (Number.isFinite(dur) && dur > 0) setDuration(dur);
      } catch {
        // Ignore transient iframe bridge errors
      }
    }, 250);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [isPlaying]);

  const loadCandidates = useCallback(
    (candidates, autoPlay = false) => {
      const list = Array.isArray(candidates) ? candidates.filter(Boolean) : [];
      candidatesRef.current = list;
      candidateIdxRef.current = 0;

      if (list.length === 0) {
        setActiveVideoId(null);
        setIsPlaying(false);
        setIsBuffering(false);
        return;
      }

      if (!readyRef.current || !playerRef.current) {
        pendingLoadRef.current = { videoId: list[0], autoPlay };
        setActiveVideoId(list[0]);
        setIsBuffering(autoPlay);
        return;
      }

      applyLoad(list[0], autoPlay);
    },
    [applyLoad]
  );

  const play = useCallback(() => {
    const player = playerRef.current;
    if (!player || !readyRef.current) return;
    try {
      setError(null);
      player.playVideo();
    } catch {
      // Ignore
    }
  }, []);

  const pause = useCallback(() => {
    const player = playerRef.current;
    if (!player || !readyRef.current) return;
    try {
      player.pauseVideo();
    } catch {
      // Ignore
    }
  }, []);

  const stop = useCallback(() => {
    pendingLoadRef.current = null;
    suppressEndedRef.current = true;
    if (kickTimerRef.current) {
      clearTimeout(kickTimerRef.current);
      kickTimerRef.current = null;
    }
    const player = playerRef.current;
    if (player && readyRef.current) {
      try {
        player.stopVideo();
      } catch {
        // Ignore
      }
    }
    setIsPlaying(false);
    setIsBuffering(false);
    setCurrentTime(0);
    setDuration(0);
    setError(null);
  }, []);

  const seekTo = useCallback((seconds) => {
    const player = playerRef.current;
    if (!player || !readyRef.current) return;
    try {
      player.seekTo(seconds, true);
      setCurrentTime(seconds);
    } catch {
      // Ignore
    }
  }, []);

  const setVolume = useCallback((val) => {
    const clamped = Math.max(0, Math.min(100, Math.round(val)));
    volumeRef.current = clamped;
    const player = playerRef.current;
    if (player && readyRef.current && typeof player.setVolume === 'function') {
      try {
        player.setVolume(clamped);
      } catch {
        // Ignore transient state errors
      }
    }
  }, []);

  return {
    isReady,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    error,
    activeVideoId,
    loadCandidates,
    play,
    pause,
    stop,
    seekTo,
    setVolume,
  };
}
