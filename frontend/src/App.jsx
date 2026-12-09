import React, { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { HomeView } from './components/HomeView';
import { MiniPlayer } from './components/MiniPlayer';
import { NowPlayingView } from './components/NowPlayingView';
import { FALLBACK_GENRES, FALLBACK_MOODS, FALLBACK_TRACKS } from './data/fallbackTracks';
import { fetchAutoMixQueue, loadInitialCatalog, searchCatalog } from './services/api';

export function App() {
  const [tracks, setTracks] = useState(FALLBACK_TRACKS);
  const [queue, setQueue] = useState(FALLBACK_TRACKS);
  const [genres, setGenres] = useState(FALLBACK_GENRES);
  const [moods, setMoods] = useState(FALLBACK_MOODS);
  const [apiOnline, setApiOnline] = useState(false);

  const [activeGenre, setActiveGenre] = useState(null);
  const [activeMood, setActiveMood] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [currentTrack, setCurrentTrack] = useState(FALLBACK_TRACKS[0]);
  const [isPlaying, setIsPlaying] = useState(true);
  const [viewMode, setViewMode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('view') === 'player' ? 'player' : 'home';
  });
  const [isFluid, setIsFluid] = useState(true);

  useEffect(() => {
    let mounted = true;
    loadInitialCatalog().then((res) => {
      if (!mounted) return;
      setTracks(res.tracks);
      setQueue(res.tracks);
      setGenres(res.genres);
      setMoods(res.moods);
      setApiOnline(res.online);
      if (res.tracks.length > 0) {
        setCurrentTrack(res.tracks[0]);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!activeGenre && !activeMood && !searchQuery.trim()) {
        const res = await loadInitialCatalog();
        if (!cancelled) setTracks(res.tracks);
        return;
      }
      const results = await searchCatalog({
        genre: activeGenre,
        mood: activeMood,
        q: searchQuery.trim() || null,
      });
      if (!cancelled) setTracks(results);
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeGenre, activeMood, searchQuery]);

  // Raccourcis clavier PC (Espace = Play/Pause, Échap = Retour accueil)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((v) => !v);
      } else if (e.key === 'Escape' && viewMode === 'player') {
        setViewMode('home');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode]);

  const handlePlayTrack = (track, openPlayer = false) => {
    setCurrentTrack(track);
    setIsPlaying(true);
    if (openPlayer) setViewMode('player');
  };

  const handleStartAutoMix = async () => {
    const ordered = await fetchAutoMixQueue();
    if (ordered.length > 0) {
      setQueue(ordered);
      setCurrentTrack(ordered[0]);
      setIsPlaying(true);
      setViewMode('player');
    }
  };

  const handleStep = (delta) => {
    if (queue.length === 0) return;
    const idx = queue.findIndex((t) => t.id === currentTrack?.id);
    const nextIdx = idx === -1 ? 0 : (idx + delta + queue.length) % queue.length;
    setCurrentTrack(queue[nextIdx]);
    setIsPlaying(true);
  };

  return (
    <div className="min-h-screen w-full bg-black text-white">
      <AnimatePresence mode="wait">
        {viewMode === 'home' ? (
          <HomeView
            key="home"
            tracks={tracks}
            genres={genres}
            moods={moods}
            activeGenre={activeGenre}
            activeMood={activeMood}
            searchQuery={searchQuery}
            apiOnline={apiOnline}
            onSearchChange={setSearchQuery}
            onSelectGenre={setActiveGenre}
            onSelectMood={setActiveMood}
            onStartAutoMix={handleStartAutoMix}
            onPlayTrack={handlePlayTrack}
          />
        ) : (
          <NowPlayingView
            key="player"
            track={currentTrack}
            queue={queue}
            isPlaying={isPlaying}
            onTogglePlay={() => setIsPlaying((v) => !v)}
            onPrev={() => handleStep(-1)}
            onNext={() => handleStep(1)}
            onMinimize={() => setViewMode('home')}
            onSelectTrack={(item) => handlePlayTrack(item, true)}
            isFluid={isFluid}
            onToggleFluid={() => setIsFluid((v) => !v)}
          />
        )}
      </AnimatePresence>

      {viewMode === 'home' && (
        <MiniPlayer
          track={currentTrack}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((v) => !v)}
          onNext={() => handleStep(1)}
          onOpenFullscreen={() => setViewMode('player')}
        />
      )}
    </div>
  );
}
