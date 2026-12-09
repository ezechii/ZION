function hexToRgb(hex) {
  const clean = (hex || '#6A4E3B').replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

function mix(rgb, target, weight) {
  return {
    r: rgb.r * (1 - weight) + target.r * weight,
    g: rgb.g * (1 - weight) + target.g * weight,
    b: rgb.b * (1 - weight) + target.b * weight,
  };
}

/**
 * Calcule une palette dynamique complète (façon SpatialFlow Material 3 Expressive)
 * à partir de la couleur dominante d'un morceau.
 */
export function buildTrackTheme(dominantHex) {
  const base = hexToRgb(dominantHex || '#8F5B3C');
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 10, g: 10, b: 12 };

  const top = mix(base, white, 0.14);
  const mid = mix(base, black, 0.25);
  const bottom = mix(base, black, 0.56);
  const sheet = mix(base, black, 0.72);
  const mini = mix(base, black, 0.45);
  const accent = mix(base, white, 0.34);
  const softText = mix(base, white, 0.72);

  return {
    bgFluid: `linear-gradient(180deg, ${rgbToHex(top.r, top.g, top.b)} 0%, ${rgbToHex(mid.r, mid.g, mid.b)} 50%, ${rgbToHex(bottom.r, bottom.g, bottom.b)} 100%)`,
    bgStatic: `linear-gradient(180deg, ${rgbToHex(mid.r, mid.g, mid.b)} 0%, ${rgbToHex(bottom.r, bottom.g, bottom.b)} 100%)`,
    orb1: rgbToHex(accent.r, accent.g, accent.b),
    orb2: rgbToHex(bottom.r, bottom.g, bottom.b),
    accent: rgbToHex(accent.r, accent.g, accent.b),
    pillBg: `rgba(${Math.round(accent.r)}, ${Math.round(accent.g)}, ${Math.round(accent.b)}, 0.30)`,
    pillText: rgbToHex(softText.r, softText.g, softText.b),
    miniBg: `rgba(${Math.round(mini.r)}, ${Math.round(mini.g)}, ${Math.round(mini.b)}, 0.84)`,
    sheetBg: `rgba(${Math.round(sheet.r)}, ${Math.round(sheet.g)}, ${Math.round(sheet.b)}, 0.88)`,
  };
}

export function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
