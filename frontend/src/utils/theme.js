import { useEffect, useState } from 'react';
import { extractCoverPalette } from './colorExtractor';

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

function clampLuminance(rgb, minFactor, maxFactor) {
  const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  if (lum > maxFactor) {
    return mix(rgb, { r: 16, g: 16, b: 18 }, Math.min(0.7, (lum - maxFactor) * 1.4));
  }
  if (lum < minFactor) {
    return mix(rgb, { r: 245, g: 245, b: 245 }, Math.min(0.4, (minFactor - lum) * 1.2));
  }
  return rgb;
}

/**
 * Construit les dégradés Fluid et Static, la couleur du bouton Play et celle
 * des panneaux flottants à partir des vraies couleurs extraites de la pochette.
 */
export function buildTrackTheme(dominantHex, extractedPalette = null) {
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 10, g: 10, b: 12 };

  const fallback = hexToRgb(dominantHex || '#6A4E3B');
  const rawTop = extractedPalette?.top || fallback;
  const rawBottom = extractedPalette?.bottom || mix(fallback, black, 0.35);
  const rawAccent = extractedPalette?.accent || mix(fallback, white, 0.32);

  // Garde un contraste lisible pour le texte blanc tout en conservant la teinte réelle de l'album
  const top = clampLuminance(mix(rawTop, black, 0.14), 0.22, 0.52);
  const mid = clampLuminance(mix(rawBottom, rawTop, 0.35), 0.14, 0.38);
  const bottom = clampLuminance(mix(rawBottom, black, 0.42), 0.08, 0.26);

  const sheet = mix(rawBottom, black, 0.68);
  const mini = mix(rawTop, black, 0.44);
  const softText = mix(rawAccent, white, 0.62);

  return {
    bgFluid: `linear-gradient(180deg, ${rgbToHex(top.r, top.g, top.b)} 0%, ${rgbToHex(mid.r, mid.g, mid.b)} 52%, ${rgbToHex(bottom.r, bottom.g, bottom.b)} 100%)`,
    bgStatic: `linear-gradient(180deg, ${rgbToHex(top.r, top.g, top.b)} 0%, ${rgbToHex(bottom.r, bottom.g, bottom.b)} 100%)`,
    orb1: rgbToHex(rawAccent.r, rawAccent.g, rawAccent.b),
    orb2: rgbToHex(rawTop.r, rawTop.g, rawTop.b),
    orb3: rgbToHex(rawBottom.r, rawBottom.g, rawBottom.b),
    accent: rgbToHex(rawAccent.r, rawAccent.g, rawAccent.b),
    pillBg: `rgba(${Math.round(rawAccent.r)}, ${Math.round(rawAccent.g)}, ${Math.round(rawAccent.b)}, 0.34)`,
    pillText: rgbToHex(softText.r, softText.g, softText.b),
    miniBg: `rgba(${Math.round(mini.r)}, ${Math.round(mini.g)}, ${Math.round(mini.b)}, 0.86)`,
    sheetBg: `rgba(${Math.round(sheet.r)}, ${Math.round(sheet.g)}, ${Math.round(sheet.b)}, 0.88)`,
  };
}

/**
 * Hook React : extrait automatiquement les vraies couleurs de la pochette active
 * dès qu'elle est disponible, avec repli sur couleur_dominante.
 */
export function useTrackTheme(track) {
  const coverUrl = track?.url_pochette || null;
  const fallbackHex = track?.couleur_dominante || '#6A4E3B';
  const [palette, setPalette] = useState(null);

  useEffect(() => {
    let cancelled = false;
    if (!coverUrl) {
      setPalette(null);
      return undefined;
    }
    extractCoverPalette(coverUrl).then((extracted) => {
      if (!cancelled) {
        setPalette(extracted);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [coverUrl]);

  return buildTrackTheme(fallbackHex, palette);
}

export function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
