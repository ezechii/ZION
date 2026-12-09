import React from 'react';

export function AlbumArtwork({ track, size = 'md', className = '' }) {
  const color = track?.couleur_dominante || '#6A4E3B';

  if (track?.url_pochette) {
    return (
      <img
        src={track.url_pochette}
        crossOrigin="anonymous"
        alt={`${track.titre} (${track.artiste})`}
        className={`object-cover select-none ${className}`}
      />
    );
  }

  const isHero = size === 'hero';
  const isCard = size === 'card';

  return (
    <div
      className={`relative overflow-hidden select-none flex flex-col justify-between ${className}`}
      style={{
        background: `radial-gradient(circle at 22% 18%, rgba(255,255,255,0.22) 0%, transparent 52%), linear-gradient(145deg, ${color} 0%, #121010 88%)`,
      }}
    >
      {/* Subtle vinyl sheen */}
      <div
        className="pointer-events-none absolute -right-1/4 -bottom-1/4 w-3/4 h-3/4 rounded-full opacity-20"
        style={{
          background: 'radial-gradient(circle, rgba(255,255,255,0.45) 0%, transparent 65%)',
        }}
      />

      {isHero && (
        <>
          <div className="relative z-10 p-7 flex items-center justify-between text-[11px] font-bold tracking-[0.22em] uppercase text-white/75">
            <span>{track?.genre_nom || 'ZION'}</span>
            {track?.annee && <span className="font-mono opacity-80">{track.annee}</span>}
          </div>
          <div className="relative z-10 p-7 pt-0">
            <div className="text-xs font-semibold uppercase tracking-widest text-white/60 truncate">
              {track?.album || 'Sanctuary Edition'}
            </div>
            <div className="zion-title text-3xl sm:text-4xl text-white leading-tight mt-1 line-clamp-2">
              {track?.titre}
            </div>
            <div className="text-sm font-medium text-white/80 mt-2 truncate">{track?.artiste}</div>
          </div>
        </>
      )}

      {isCard && (
        <>
          <div className="relative z-10 p-3.5 flex justify-between items-center text-[10px] font-bold tracking-widest uppercase text-white/75">
            <span className="truncate">{track?.genre_nom}</span>
            {track?.note_moyenne != null && (
              <span className="font-mono px-2 py-0.5 rounded-full bg-black/35 text-white">
                ★ {Number(track.note_moyenne).toFixed(1)}
              </span>
            )}
          </div>
          <div className="relative z-10 p-3.5 pt-0">
            <div className="zion-title text-lg leading-tight text-white line-clamp-2">
              {track?.album || track?.titre}
            </div>
            <div className="text-xs text-white/70 truncate mt-0.5">{track?.artiste}</div>
          </div>
        </>
      )}
    </div>
  );
}
