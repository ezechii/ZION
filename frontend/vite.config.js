import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const ytMemoryCache = new Map();

function normalizeAscii(str) {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function meaningfulTokens(normalized) {
  if (!normalized) return [];
  return normalized.split(' ').filter((p) => p.length >= 2 || /^\d+$/.test(p));
}

function scoreYouTubeCandidate(mTitle, mAuthor, normTitle, normArtist, titleTokens, artistTokens) {
  let score = 0;
  let titleMatched = false;

  if (normTitle && mTitle.includes(normTitle)) {
    score += 45;
    titleMatched = true;
    if (mTitle === normTitle) score += 10;
  } else if (titleTokens.length > 0) {
    const hits = titleTokens.filter((tok) => mTitle.includes(tok)).length;
    if (hits === titleTokens.length) {
      score += 38;
      titleMatched = true;
    } else if (hits > 0 && hits / titleTokens.length >= 0.6) {
      score += 18;
      titleMatched = true;
    } else {
      score -= 30;
    }
  }

  const combined = `${mAuthor} ${mTitle}`;
  if (normArtist && combined.includes(normArtist)) {
    score += 22;
  } else if (artistTokens.length > 0) {
    const aHits = artistTokens.filter((tok) => combined.includes(tok)).length;
    if (aHits > 0) {
      score += Math.round(18 * (aHits / artistTokens.length));
    }
  }

  if (titleMatched && mAuthor.includes('topic')) score += 14;
  if (titleMatched && mTitle.includes('audio')) score += 8;
  if (mTitle.includes('live') && !normTitle.includes('live')) score -= 10;
  for (const tag of ['cover', 'slowed', 'drumless', 'instrumental', 'karaoke', 'remix', 'sped up', 'nightcore', '8d']) {
    if (mTitle.includes(tag) && !normTitle.includes(tag)) score -= 14;
  }
  return score;
}

async function resolveYouTubeInNode(artist, title, apiKey = '', deezerId = '') {
  const cacheKey = deezerId ? `dz:${deezerId}` : `${normalizeAscii(artist)}::${normalizeAscii(title)}`;
  if (ytMemoryCache.has(cacheKey)) {
    return { ...ytMemoryCache.get(cacheKey), cached: true };
  }

  if (apiKey) {
    try {
      const q = encodeURIComponent(`${artist} ${title} official audio`);
      const apiUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=6&q=${q}&key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(apiUrl, { signal: AbortSignal.timeout(4500) });
      if (res.ok) {
        const data = await res.json();
        const candidates = (data?.items || [])
          .map((it) => it?.id?.videoId)
          .filter(Boolean);
        if (candidates.length > 0) {
          const out = { video_id: candidates[0], candidates, resolved_via: 'youtube_data_api_v3' };
          ytMemoryCache.set(cacheKey, out);
          return { ...out, cached: false };
        }
      }
    } catch {
      // Repli automatique sur la résolution publique sans clé
    }
  }

  const q = encodeURIComponent(`${artist} ${title} official audio`);
  const res = await fetch(`https://www.youtube.com/results?search_query=${q}&sp=EgIQAQ%253D%253D`, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',
      'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
      Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+999',
    },
    signal: AbortSignal.timeout(4500),
  });

  if (!res.ok) return null;
  const html = await res.text();
  const rawIds = [...new Set([...html.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)].map((m) => m[1]))].slice(0, 8);
  if (rawIds.length === 0) return null;

  const normTitle = normalizeAscii(title);
  const normArtist = normalizeAscii(artist);
  const titleTokens = meaningfulTokens(normTitle);
  const artistTokens = meaningfulTokens(normArtist);

  const checks = await Promise.all(
    rawIds.map(async (id) => {
      try {
        const oe = await fetch(
          `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`,
          { signal: AbortSignal.timeout(3000) }
        );
        if (!oe.ok) return null;
        const meta = await oe.json();
        const mTitle = normalizeAscii(meta.title);
        const mAuthor = normalizeAscii(meta.author_name);
        const score = scoreYouTubeCandidate(mTitle, mAuthor, normTitle, normArtist, titleTokens, artistTokens);
        return { id, score };
      } catch {
        return null;
      }
    })
  );

  const valid = checks.filter(Boolean).sort((a, b) => b.score - a.score);
  const ordered = valid.length > 0 ? valid.map((v) => v.id) : rawIds;
  const out = {
    video_id: ordered[0],
    candidates: ordered,
    resolved_via: valid.length > 0 ? 'youtube_oembed' : 'youtube_search_fallback',
  };
  if (valid.length > 0) {
    ytMemoryCache.set(cacheKey, out);
  }
  return { ...out, cached: false };
}

function attachYoutubeResolverMiddleware(middlewares) {
  // YouTube bloque les iframes quand le Referer est une IP brute (127.0.0.1) sur les titres majors :
  // on redirige proprement vers localhost dès le chargement initial.
  middlewares.use((req, res, next) => {
    const host = String(req.headers.host || '');
    if (req.method === 'GET' && host.startsWith('127.0.0.1') && !(req.url || '').startsWith('/api/')) {
      const targetHost = host.replace(/^127\.0\.0\.1/, 'localhost');
      res.statusCode = 302;
      res.setHeader('Location', `http://${targetHost}${req.url || '/'}`);
      res.end();
      return;
    }
    next();
  });

  middlewares.use('/api/resolve/youtube', async (req, res, next) => {
    const parsed = new URL(req.url || '', 'http://localhost');
    if (parsed.pathname !== '/' && parsed.pathname !== '') {
      next();
      return;
    }
    if (req.method !== 'GET') {
      res.statusCode = 405;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ status: 'error', message: 'Méthode non autorisée.' }));
      return;
    }

    const artist = (parsed.searchParams.get('artist') || '').trim();
    const title = (parsed.searchParams.get('title') || '').trim();
    const deezerId = (parsed.searchParams.get('deezer_id') || '').trim();
    const headerKey = req.headers['x-youtube-api-key'] || '';
    const apiKey = (
      (typeof headerKey === 'string' ? headerKey : '') ||
      process.env.VITE_YOUTUBE_API_KEY ||
      ''
    ).trim();

    if (!artist || !title) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ status: 'error', message: 'Les paramètres artist et title sont obligatoires.' }));
      return;
    }

    // Si la stack Docker PHP/MySQL tourne sur :8080, on lui délègue (ECONNREFUSED immédiat si arrêtée)
    try {
      const upstream = await fetch(`http://127.0.0.1:8080/api/resolve/youtube${parsed.search}`, {
        headers: apiKey ? { 'X-YouTube-Api-Key': apiKey } : {},
        signal: AbortSignal.timeout(6000),
      });
      if (upstream.ok) {
        const body = await upstream.text();
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(body);
        return;
      }
    } catch {
      // Docker non lancé en local : résolution directe par le middleware Node
    }

    try {
      const resolved = await resolveYouTubeInNode(artist, title, apiKey, deezerId);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      if (!resolved) {
        res.statusCode = 404;
        res.end(JSON.stringify({ status: 'error', message: 'Aucun flux YouTube intégrable trouvé.' }));
        return;
      }
      res.statusCode = 200;
      res.end(JSON.stringify({ status: 'success', data: resolved }));
    } catch {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ status: 'error', message: 'Erreur réseau lors de la résolution YouTube.' }));
    }
  });
}

function zionYoutubeResolverPlugin() {
  return {
    name: 'zion-youtube-resolver',
    configureServer(server) {
      attachYoutubeResolverMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachYoutubeResolverMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), zionYoutubeResolverPlugin()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
});
