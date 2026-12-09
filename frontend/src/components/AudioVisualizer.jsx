import React from 'react';

export function AudioVisualizer({ levels, accent, isPlaying }) {
  return (
    <div
      className="flex items-end justify-center gap-[3px] h-5 px-2"
      aria-label={isPlaying ? 'Visualiseur audio actif' : 'Visualiseur en pause'}
    >
      {levels.map((level, idx) => (
        <span
          key={idx}
          className="w-[3px] rounded-full transition-all duration-100"
          style={{
            height: `${Math.round(Math.max(0.18, level) * 18)}px`,
            background: idx % 2 === 0 ? accent : 'rgba(255, 255, 255, 0.65)',
            opacity: isPlaying ? 0.92 : 0.35,
          }}
        />
      ))}
    </div>
  );
}
