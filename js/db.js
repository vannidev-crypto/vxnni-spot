/**
 * vxnniSpot — Database Module (IndexedDB)
 * Acts as the client-side SQLite equivalent for PWA offline support.
 * Uses IndexedDB with a clean promise-based API.
 */

const DB = (() => {
  const DB_NAME    = 'vxnnispot_db';
  const DB_VERSION = 2;
  let db = null;

  // ── Schema ──────────────────────────────────────────────────────────────
  const STORES = {
    users:     { keyPath: 'id', autoIncrement: true },
    playlists: { keyPath: 'id', autoIncrement: true },
    tracks:    { keyPath: 'videoId' },
    liked:     { keyPath: 'id', autoIncrement: true },
    history:   { keyPath: 'id', autoIncrement: true },
    settings:  { keyPath: 'key' },
  };

  // ── Open / Migrate ───────────────────────────────────────────────────────
  async function open() {
    if (db) return db;
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = (e) => {
        const database = e.target.result;

        // Users store
        if (!database.objectStoreNames.contains('users')) {
          const us = database.createObjectStore('users', STORES.users);
          us.createIndex('username', 'username', { unique: true });
          us.createIndex('email',    'email',    { unique: true });
        }

        // Playlists store
        if (!database.objectStoreNames.contains('playlists')) {
          const ps = database.createObjectStore('playlists', STORES.playlists);
          ps.createIndex('userId',    'userId',    { unique: false });
          ps.createIndex('createdAt', 'createdAt', { unique: false });
        }

        // Tracks (cache) store
        if (!database.objectStoreNames.contains('tracks')) {
          const ts = database.createObjectStore('tracks', STORES.tracks);
          ts.createIndex('title',    'title',    { unique: false });
          ts.createIndex('cachedAt', 'cachedAt', { unique: false });
        }

        // Liked songs store
        if (!database.objectStoreNames.contains('liked')) {
          const ls = database.createObjectStore('liked', STORES.liked);
          ls.createIndex('userId',  'userId',  { unique: false });
          ls.createIndex('videoId', 'videoId', { unique: false });
          ls.createIndex('userId_videoId', ['userId','videoId'], { unique: true });
        }

        // Playback history
        if (!database.objectStoreNames.contains('history')) {
          const hs = database.createObjectStore('history', STORES.history);
          hs.createIndex('userId',    'userId',    { unique: false });
          hs.createIndex('playedAt',  'playedAt',  { unique: false });
        }

        // Settings
        if (!database.objectStoreNames.contains('settings')) {
          database.createObjectStore('settings', STORES.settings);
        }
      };

      req.onsuccess = (e) => { db = e.target.result; resolve(db); };
      req.onerror   = (e) => reject(new Error(`DB open failed: ${e.target.error}`));
    });
  }

  // ── Generic CRUD helpers ─────────────────────────────────────────────────
  async function transaction(storeName, mode = 'readonly') {
    const database = await open();
    return database.transaction(storeName, mode).objectStore(storeName);
  }

  function promisify(req) {
    return new Promise((res, rej) => {
      req.onsuccess = () => res(req.result);
      req.onerror   = () => rej(req.error);
    });
  }

  async function put(storeName, data)    { const s = await transaction(storeName,'readwrite'); return promisify(s.put(data)); }
  async function get(storeName, key)     { const s = await transaction(storeName,'readonly');  return promisify(s.get(key)); }
  async function del(storeName, key)     { const s = await transaction(storeName,'readwrite'); return promisify(s.delete(key)); }
  async function getAll(storeName)       { const s = await transaction(storeName,'readonly');  return promisify(s.getAll()); }
  async function getAllByIndex(storeName, indexName, value) {
    const s = await transaction(storeName,'readonly');
    const idx = s.index(indexName);
    return promisify(idx.getAll(value));
  }
  async function getByIndex(storeName, indexName, value) {
    const s = await transaction(storeName,'readonly');
    const idx = s.index(indexName);
    return promisify(idx.get(value));
  }
  async function deleteByIndex(storeName, indexName, value) {
    const s = await transaction(storeName,'readwrite');
    const idx = s.index(indexName);
    const keys = await promisify(idx.getAllKeys(value));
    await Promise.all(keys.map(k => promisify(s.delete(k))));
  }

  // ══════════════════════════════════════════════
  // USERS
  // ══════════════════════════════════════════════
  async function createUser({ username, email, password }) {
    const existing = await getByIndex('users','username',username).catch(()=>null);
    if (existing) throw new Error('El nombre de usuario ya existe');
    const existingEmail = await getByIndex('users','email',email).catch(()=>null);
    if (existingEmail) throw new Error('El email ya está registrado');

    const hash = await hashPassword(password);
    const user = { username, email, passwordHash: hash, createdAt: Date.now() };
    const id = await put('users', user);
    return { id, username, email };
  }

  async function loginUser(username, password) {
    const user = await getByIndex('users','username',username);
    if (!user) throw new Error('Usuario no encontrado');
    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) throw new Error('Contraseña incorrecta');
    const { passwordHash: _, ...safe } = user;
    return safe;
  }

  // Simple password hashing using Web Crypto API
  async function hashPassword(password) {
    const encoder = new TextEncoder();
    const salt    = crypto.getRandomValues(new Uint8Array(16));
    const keyMat  = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits    = await crypto.subtle.deriveBits(
      { name:'PBKDF2', salt, iterations:100000, hash:'SHA-256' }, keyMat, 256
    );
    const hashArr  = Array.from(new Uint8Array(bits));
    const saltArr  = Array.from(salt);
    return JSON.stringify({ hash: hashArr, salt: saltArr });
  }

  async function verifyPassword(password, stored) {
    const { hash: storedHash, salt: saltArr } = JSON.parse(stored);
    const salt    = new Uint8Array(saltArr);
    const encoder = new TextEncoder();
    const keyMat  = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits    = await crypto.subtle.deriveBits(
      { name:'PBKDF2', salt, iterations:100000, hash:'SHA-256' }, keyMat, 256
    );
    const hash = Array.from(new Uint8Array(bits));
    return storedHash.every((b,i) => b === hash[i]);
  }

  // ══════════════════════════════════════════════
  // PLAYLISTS
  // ══════════════════════════════════════════════
  async function createPlaylist({ userId, name, description = '' }) {
    if (!name?.trim()) throw new Error('El nombre de la playlist es requerido');
    const playlist = {
      userId, name: name.trim(), description: description.trim(),
      tracks: [], coverUrl: null, createdAt: Date.now(), updatedAt: Date.now()
    };
    const id = await put('playlists', playlist);
    return { ...playlist, id };
  }

  async function getUserPlaylists(userId) {
    return getAllByIndex('playlists','userId', userId);
  }

  async function getPlaylist(id) {
    return get('playlists', id);
  }

  async function addTrackToPlaylist(playlistId, track) {
    const playlist = await getPlaylist(playlistId);
    if (!playlist) throw new Error('Playlist no encontrada');
    const alreadyIn = playlist.tracks.some(t => t.videoId === track.videoId);
    if (alreadyIn) throw new Error('La canción ya está en la playlist');
    playlist.tracks.push({ ...track, addedAt: Date.now() });
    playlist.updatedAt = Date.now();
    if (!playlist.coverUrl && track.thumbnail) playlist.coverUrl = track.thumbnail;
    await put('playlists', playlist);
    return playlist;
  }

  async function removeTrackFromPlaylist(playlistId, videoId) {
    const playlist = await getPlaylist(playlistId);
    if (!playlist) throw new Error('Playlist no encontrada');
    playlist.tracks = playlist.tracks.filter(t => t.videoId !== videoId);
    playlist.updatedAt = Date.now();
    await put('playlists', playlist);
    return playlist;
  }

  async function deletePlaylist(id) {
    await del('playlists', id);
  }

  // ══════════════════════════════════════════════
  // LIKED SONGS
  // ══════════════════════════════════════════════
  async function likeTrack(userId, track) {
    const existing = await isLiked(userId, track.videoId);
    if (existing) throw new Error('Ya está en Me gusta');
    await put('liked', { userId, videoId: track.videoId, track, likedAt: Date.now() });
  }

  async function unlikeTrack(userId, videoId) {
    const all = await getLikedSongs(userId);
    const record = all.find(r => r.videoId === videoId);
    if (record?.id) await del('liked', record.id);
  }

  async function isLiked(userId, videoId) {
    const all = await getAllByIndex('liked','userId',userId);
    return all.some(r => r.videoId === videoId);
  }

  async function getLikedSongs(userId) {
    return getAllByIndex('liked','userId',userId);
  }

  // ══════════════════════════════════════════════
  // TRACK CACHE
  // ══════════════════════════════════════════════
  async function cacheTrack(track) {
    await put('tracks', { ...track, cachedAt: Date.now() });
  }

  async function getCachedTrack(videoId) {
    return get('tracks', videoId);
  }

  // ══════════════════════════════════════════════
  // HISTORY
  // ══════════════════════════════════════════════
  async function addToHistory(userId, track) {
    await put('history', { userId, track, videoId: track.videoId, playedAt: Date.now() });
    // Keep last 100 items per user
    const all = await getAllByIndex('history','userId',userId);
    if (all.length > 100) {
      const sorted = all.sort((a,b) => a.playedAt - b.playedAt);
      for (let i=0; i < all.length - 100; i++) {
        if (sorted[i]?.id) await del('history', sorted[i].id);
      }
    }
  }

  async function getHistory(userId) {
    const all = await getAllByIndex('history','userId',userId);
    return all.sort((a,b) => b.playedAt - a.playedAt).slice(0,20);
  }

  // ══════════════════════════════════════════════
  // SETTINGS
  // ══════════════════════════════════════════════
  async function setSetting(key, value) { await put('settings', { key, value }); }
  async function getSetting(key) {
    const r = await get('settings', key);
    return r?.value;
  }

  // Public API
  return {
    open, put, get, del, getAll,
    createUser, loginUser,
    createPlaylist, getUserPlaylists, getPlaylist,
    addTrackToPlaylist, removeTrackFromPlaylist, deletePlaylist,
    likeTrack, unlikeTrack, isLiked, getLikedSongs,
    cacheTrack, getCachedTrack,
    addToHistory, getHistory,
    setSetting, getSetting,
  };
})();

// Initialize DB on load
DB.open().catch(err => console.error('[DB] Init error:', err));
