const paletteCache = new Map();

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let s = 0;
  let h = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return { h, s, l };
}

function hslToRgb(h, s, l) {
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, h) * 255),
    b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  };
}

function quantizeRegion(pixels) {
  if (pixels.length === 0) return null;
  const buckets = new Map();

  for (const p of pixels) {
    const rq = p.r >> 4;
    const gq = p.g >> 4;
    const bq = p.b >> 4;
    const key = (rq << 8) | (gq << 4) | bq;
    const weight = 1 + p.s * 2.4;
    const cur = buckets.get(key) || { r: 0, g: 0, b: 0, w: 0 };
    cur.r += p.r * weight;
    cur.g += p.g * weight;
    cur.b += p.b * weight;
    cur.w += weight;
    buckets.set(key, cur);
  }

  let best = null;
  for (const entry of buckets.values()) {
    if (!best || entry.w > best.w) {
      best = entry;
    }
  }

  return best
    ? {
        r: Math.round(best.r / best.w),
        g: Math.round(best.g / best.w),
        b: Math.round(best.b / best.w),
      }
    : null;
}

function pickVibrantAccent(pixels, fallbackRgb) {
  const buckets = new Map();

  for (const p of pixels) {
    if (p.s < 0.22 || p.l < 0.16 || p.l > 0.82) continue;
    const rq = p.r >> 4;
    const gq = p.g >> 4;
    const bq = p.b >> 4;
    const key = (rq << 8) | (gq << 4) | bq;
    const vibrancy = p.s * p.s * (1 - Math.abs(p.l - 0.52) * 1.4);
    const cur = buckets.get(key) || { r: 0, g: 0, b: 0, count: 0, score: 0 };
    cur.r += p.r;
    cur.g += p.g;
    cur.b += p.b;
    cur.count += 1;
    cur.score += vibrancy;
    buckets.set(key, cur);
  }

  let best = null;
  for (const entry of buckets.values()) {
    if (entry.count < 3) continue;
    const weighted = entry.score * Math.log2(entry.count + 1);
    if (!best || weighted > best.weighted) {
      best = { ...entry, weighted };
    }
  }

  if (!best) {
    const hsl = rgbToHsl(fallbackRgb.r, fallbackRgb.g, fallbackRgb.b);
    return hslToRgb(hsl.h, Math.min(0.75, Math.max(0.35, hsl.s * 1.3)), 0.58);
  }

  const raw = {
    r: Math.round(best.r / best.count),
    g: Math.round(best.g / best.count),
    b: Math.round(best.b / best.count),
  };
  const hsl = rgbToHsl(raw.r, raw.g, raw.b);
  return hslToRgb(hsl.h, Math.min(0.88, Math.max(0.48, hsl.s)), Math.min(0.64, Math.max(0.46, hsl.l)));
}

/**
 * Extrait une palette réelle (haut, bas, accent vibrant) depuis les pixels
 * d'une pochette d'album via un canvas offscreen (CORS anonymous).
 */
export function extractCoverPalette(imageUrl) {
  if (!imageUrl) return Promise.resolve(null);
  if (paletteCache.has(imageUrl)) {
    return Promise.resolve(paletteCache.get(imageUrl));
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';

    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }

        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        const topPixels = [];
        const bottomPixels = [];
        const allPixels = [];

        for (let y = 0; y < size; y += 1) {
          for (let x = 0; x < size; x += 1) {
            const idx = (y * size + x) * 4;
            const a = data[idx + 3];
            if (a < 200) continue;

            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const { s, l } = rgbToHsl(r, g, b);

            // Ignore les marges blanches (ex. bordure d'album) et le noir absolu
            if (l > 0.87 || l < 0.05) continue;

            const px = { r, g, b, s, l };
            allPixels.push(px);
            if (y < size * 0.5) {
              topPixels.push(px);
            } else {
              bottomPixels.push(px);
            }
          }
        }

        if (allPixels.length < 10) {
          paletteCache.set(imageUrl, null);
          resolve(null);
          return;
        }

        const primary = quantizeRegion(topPixels.length >= 8 ? topPixels : allPixels);
        const secondary = quantizeRegion(bottomPixels.length >= 8 ? bottomPixels : allPixels) || primary;
        const accent = pickVibrantAccent(allPixels, secondary || primary);

        const palette = {
          top: primary,
          bottom: secondary,
          accent,
        };
        paletteCache.set(imageUrl, palette);
        resolve(palette);
      } catch {
        paletteCache.set(imageUrl, null);
        resolve(null);
      }
    };

    img.onerror = () => {
      paletteCache.set(imageUrl, null);
      resolve(null);
    };

    img.src = imageUrl;
  });
}
