/**
 * vxnniSpot — YouTube Integration Module
 * Uses YouTube Data API v3 (no yt-dlp needed).
 * Playback via YouTube IFrame API (legal & free).
 */

const YouTube = (() => {
  // ── CONFIG ────────────────────────────────────────────────────────────
  // La API key se lee de js/config.js (gitignored).
  // Copia js/config.example.js → js/config.js y pon tu key real ahí.
  const API_KEY  = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.YOUTUBE_API_KEY)
                   ? APP_CONFIG.YOUTUBE_API_KEY
                   : '';
  const BASE_URL = 'https://www.googleapis.com/youtube/v3';

  // Cache for API results to reduce quota usage
  const cache = new Map();
  const CACHE_TTL = 10 * 60 * 1000; // 10 min

  // ── SEARCH ────────────────────────────────────────────────────────────
  async function search(query, { maxResults = 20, type = 'video' } = {}) {
    if (!query?.trim()) return [];

    const cacheKey = `search:${query}:${maxResults}:${type}`;
    const cached   = getFromCache(cacheKey);
    if (cached) return cached;

    // Check if offline
    if (!navigator.onLine) {
      console.warn('[YT] Offline — returning cached results only');
      return getOfflineResults(query);
    }

    try {
      const params = new URLSearchParams({
        part: 'snippet',
        q: query,
        type,
        maxResults,
        videoCategoryId: '', // all categories
        key: API_KEY,
        safeSearch: 'none',
        relevanceLanguage: 'es',
      });

      const res = await fetchWithTimeout(`${BASE_URL}/search?${params}`, 8000);

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        handleApiError(res.status, errBody);
        return [];
      }

      const data = await res.json();
      const results = (data.items || []).map(normalizeSearchItem);

      setCache(cacheKey, results);
      return results;

    } catch (err) {
      if (err.name === 'AbortError') throw new Error('La búsqueda tardó demasiado. Verifica tu conexión.');
      throw err;
    }
  }

  // ── GET VIDEO DETAILS ─────────────────────────────────────────────────
  async function getVideoDetails(videoId) {
    const cacheKey = `video:${videoId}`;
    const cached   = getFromCache(cacheKey);
    if (cached) return cached;

    // Return from IndexedDB cache if offline
    const dbCached = await DB.getCachedTrack(videoId).catch(() => null);
    if (dbCached) return dbCached;

    if (!navigator.onLine) return null;

    try {
      const params = new URLSearchParams({
        part: 'snippet,contentDetails,statistics',
        id: videoId,
        key: API_KEY,
      });
      const res  = await fetchWithTimeout(`${BASE_URL}/videos?${params}`, 8000);
      if (!res.ok) return null;
      const data = await res.json();
      if (!data.items?.length) return null;

      const detail = normalizeVideoDetail(data.items[0]);
      setCache(cacheKey, detail);
      await DB.cacheTrack(detail).catch(() => {});
      return detail;

    } catch {
      return null;
    }
  }

  // ── TRENDING / DISCOVER ───────────────────────────────────────────────
  async function getTrending({ category = 'music', regionCode = 'MX' } = {}) {
    const cacheKey = `trending:${category}:${regionCode}`;
    const cached   = getFromCache(cacheKey);
    if (cached) return cached;

    if (!navigator.onLine) return [];

    try {
      // Music videos category ID = 10
      const params = new URLSearchParams({
        part: 'snippet,contentDetails',
        chart: 'mostPopular',
        videoCategoryId: '10',
        regionCode,
        maxResults: 24,
        key: API_KEY,
      });
      const res  = await fetchWithTimeout(`${BASE_URL}/videos?${params}`, 8000);
      if (!res.ok) return [];
      const data = await res.json();
      const results = (data.items || []).map(normalizeVideoDetail);
      setCache(cacheKey, results);
      return results;

    } catch {
      return [];
    }
  }

  // ── SEARCH SUGGESTIONS ────────────────────────────────────────────────
  // Uses YouTube's suggest endpoint (CORS-friendly via proxy workaround)
  async function getSuggestions(query) {
    if (!query?.trim() || query.length < 2) return [];
    try {
      // Google's autocomplete API (no key needed)
      const url = `https://suggestqueries.google.com/complete/search?client=youtube&ds=yt&q=${encodeURIComponent(query)}&callback=?`;
      // Since this uses JSONP, we'll fall back to static suggestions
      return generateSuggestions(query);
    } catch {
      return [];
    }
  }

  function generateSuggestions(query) {
    const genres = ['música','video','official','lyrics','en vivo','acoustic','remix','cover'];
    return genres.slice(0,5).map(g => `${query} ${g}`);
  }

  // ── NORMALIZATION ─────────────────────────────────────────────────────
  function normalizeSearchItem(item) {
    const s  = item.snippet || {};
    const id = item.id?.videoId || item.id;
    return {
      videoId:   id,
      title:     decodeHtml(s.title   || 'Sin título'),
      artist:    decodeHtml(s.channelTitle || 'Desconocido'),
      thumbnail: getBestThumbnail(s.thumbnails),
      description: decodeHtml(s.description || ''),
      publishedAt: s.publishedAt,
      isVideo:   true,
      source:    'youtube',
    };
  }

  function normalizeVideoDetail(item) {
    const s = item.snippet || {};
    return {
      videoId:   item.id,
      title:     decodeHtml(s.title || 'Sin título'),
      artist:    decodeHtml(s.channelTitle || 'Desconocido'),
      thumbnail: getBestThumbnail(s.thumbnails),
      description: decodeHtml(s.description || ''),
      publishedAt: s.publishedAt,
      duration:  parseDuration(item.contentDetails?.duration),
      viewCount: item.statistics?.viewCount || 0,
      isVideo:   true,
      source:    'youtube',
    };
  }

  function getBestThumbnail(thumbs) {
    if (!thumbs) return '';
    return thumbs.maxres?.url || thumbs.high?.url || thumbs.medium?.url || thumbs.default?.url || '';
  }

  function parseDuration(iso) {
    if (!iso) return 0;
    const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!match) return 0;
    const [,h=0,m=0,s=0] = match;
    return (+h * 3600) + (+m * 60) + +s;
  }

  function decodeHtml(str) {
    const el = document.createElement('div');
    el.innerHTML = str;
    return el.textContent || el.innerText || str;
  }

  // ── CACHE HELPERS ─────────────────────────────────────────────────────
  function setCache(key, data) {
    cache.set(key, { data, ts: Date.now() });
  }
  function getFromCache(key) {
    const entry = cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.ts > CACHE_TTL) { cache.delete(key); return null; }
    return entry.data;
  }

  async function getOfflineResults(query) {
    try {
      const all = await DB.getAll('tracks');
      const q   = query.toLowerCase();
      return all.filter(t => t.title?.toLowerCase().includes(q) || t.artist?.toLowerCase().includes(q));
    } catch {
      return [];
    }
  }

  // ── FETCH WITH TIMEOUT ────────────────────────────────────────────────
  function fetchWithTimeout(url, ms) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    return fetch(url, { signal: controller.signal })
      .finally(() => clearTimeout(timer));
  }

  // ── API ERROR HANDLER ─────────────────────────────────────────────────
  function handleApiError(status, body) {
    const reason = body?.error?.errors?.[0]?.reason || '';
    const msgs = {
      403: reason === 'quotaExceeded'
        ? 'Límite de API alcanzado. Inténtalo más tarde.'
        : 'Acceso denegado a YouTube API.',
      400: 'Solicitud inválida a YouTube API.',
      404: 'Recurso no encontrado en YouTube.',
    };
    const msg = msgs[status] || `Error de YouTube API (${status})`;
    console.error('[YT]', msg, body);
    throw new Error(msg);
  }

  return { search, getVideoDetails, getTrending, getSuggestions };
})();

// ══════════════════════════════════════════════
// YouTube IFrame Player Manager
// ══════════════════════════════════════════════
const YTPlayer = (() => {
  let player     = null;
  let isReady    = false;
  let pendingId  = null;
  let onReadyCb  = null;
  let onStateCb  = null;
  let onErrorCb  = null;

  // Load IFrame API
  function loadAPI() {
    if (window.YT) { initPlayer(); return; }
    const script = document.createElement('script');
    script.src   = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(script);
    window.onYouTubeIframeAPIReady = initPlayer;
  }

  function initPlayer() {
    const container = document.getElementById('youtube-player-container');
    if (!container) return;

    player = new YT.Player(container, {
      height: '100%',
      width:  '100%',
      playerVars: {
        autoplay: 1,
        controls: 1,
        rel: 0,
        modestbranding: 1,
        iv_load_policy: 3,
        playsinline: 1,
        enablejsapi: 1,
      },
      events: {
        onReady:       handleReady,
        onStateChange: handleStateChange,
        onError:       handleError,
      }
    });
  }

  function handleReady(e) {
    isReady = true;
    onReadyCb?.();
    if (pendingId) { cueVideo(pendingId); pendingId = null; }
  }

  function handleStateChange(e) {
    onStateCb?.(e.data);
  }

  function handleError(e) {
    const errors = {
      2:   'ID de video inválido.',
      5:   'Error del reproductor HTML5.',
      100: 'Video no encontrado o eliminado.',
      101: 'El propietario no permite reproducción embebida.',
      150: 'El propietario no permite reproducción embebida.',
    };
    const msg = errors[e.data] || `Error de reproducción (${e.data})`;
    console.error('[YTPlayer]', msg);
    onErrorCb?.(msg);
  }

  function cueVideo(videoId) {
    if (!isReady || !player) { pendingId = videoId; return; }
    player.loadVideoById(videoId);
  }

  function play()   { player?.playVideo?.();  }
  function pause()  { player?.pauseVideo?.(); }
  function stop()   { player?.stopVideo?.();  }
  function seek(s)  { player?.seekTo?.(s, true); }
  function setVol(v){ player?.setVolume?.(v); }
  function getTime(){ return player?.getCurrentTime?.() || 0; }
  function getDur() { return player?.getDuration?.() || 0; }
  function getState(){ return player?.getPlayerState?.() ?? -1; }
  function isPlaying(){ return getState() === YT?.PlayerState?.PLAYING; }

  function onReady(cb)  { onReadyCb  = cb; }
  function onState(cb)  { onStateCb  = cb; }
  function onError(cb)  { onErrorCb  = cb; }

  return { loadAPI, cueVideo, play, pause, stop, seek, setVol, getTime, getDur, getState, isPlaying, onReady, onState, onError };
})();
