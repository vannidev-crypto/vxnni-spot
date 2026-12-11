/**
 * vxnniSpot — Main Application Module
 * Orchestrates auth, pages, routing, Three.js background, PWA, and connectivity.
 */

// ══════════════════════════════════════════════
// APP STATE
// ══════════════════════════════════════════════
const AppState = (() => {
  let _user = null;
  let _page = 'home';
  let _playlistId = null;

  return {
    getUser:  ()    => _user,
    setUser:  (u)   => { _user = u; },
    get currentPage()     { return _page; },
    set currentPage(p)    { _page = p; },
    get currentPlaylistId() { return _playlistId; },
    set currentPlaylistId(id) { _playlistId = id; },
  };
})();

// ══════════════════════════════════════════════
// AUTH
// ══════════════════════════════════════════════
function authTab(tab) {
  ['login','register'].forEach(t => {
    document.getElementById(`tab-${t}`)?.classList.toggle('active', t === tab);
    document.getElementById(`form-${t}`)?.classList.toggle('hidden', t !== tab);
  });
}

async function handleLogin() {
  const username = document.getElementById('login-user')?.value?.trim();
  const password = document.getElementById('login-pass')?.value;
  const errorEl  = document.getElementById('login-error');

  if (!username || !password) {
    showAuthError('login', 'Completa todos los campos');
    return;
  }

  try {
    const user = await DB.loginUser(username, password);
    setCurrentUser(user);
    await DB.setSetting('lastUser', JSON.stringify(user));
    enterApp();
  } catch (err) {
    showAuthError('login', err.message);
  }
}

async function handleRegister() {
  const username = document.getElementById('reg-user')?.value?.trim();
  const email    = document.getElementById('reg-email')?.value?.trim();
  const password = document.getElementById('reg-pass')?.value;
  const errorEl  = document.getElementById('reg-error');
  const successEl = document.getElementById('reg-success');

  if (!username || !email || !password) {
    showAuthError('reg', 'Completa todos los campos');
    return;
  }
  if (username.length < 3)  { showAuthError('reg', 'El usuario debe tener al menos 3 caracteres'); return; }
  if (password.length < 6)  { showAuthError('reg', 'La contraseña debe tener al menos 6 caracteres'); return; }
  if (!email.includes('@'))  { showAuthError('reg', 'Email inválido'); return; }

  try {
    const user = await DB.createUser({ username, email, password });
    successEl.textContent = '¡Cuenta creada! Iniciando sesión...';
    successEl.classList.remove('hidden');
    document.getElementById('reg-error').classList.add('hidden');
    setTimeout(async () => {
      const loggedUser = await DB.loginUser(username, password);
      setCurrentUser(loggedUser);
      await DB.setSetting('lastUser', JSON.stringify(loggedUser));
      enterApp();
    }, 1200);
  } catch (err) {
    showAuthError('reg', err.message);
  }
}

function handleGuestLogin() {
  const guest = { id: 0, username: 'invitado', email: '' };
  setCurrentUser(guest);
  enterApp();
}

function showAuthError(prefix, msg) {
  const el = document.getElementById(`${prefix}-error`);
  if (el) { el.textContent = msg; el.classList.remove('hidden'); }
}

function setCurrentUser(user) {
  AppState.setUser(user);
  const initial = (user.username?.[0] || '?').toUpperCase();
  ['user-avatar','user-avatar-mobile','menu-avatar'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = initial;
  });
  const displayName = document.getElementById('user-display-name');
  if (displayName) displayName.textContent = user.username;
  const menuUser  = document.getElementById('menu-username');
  const menuEmail = document.getElementById('menu-email');
  if (menuUser)  menuUser.textContent  = user.username;
  if (menuEmail) menuEmail.textContent = user.email || 'Invitado';
}

function enterApp() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  document.getElementById('app').classList.add('flex');
  Player.init();
  UI.renderSidebarPlaylists();
  navigate('home');
  setupThreeBackground();
}

async function handleLogout() {
  closeUserMenu();
  AppState.setUser(null);
  await DB.setSetting('lastUser', null).catch(() => {});
  document.getElementById('app').classList.add('hidden');
  document.getElementById('app').classList.remove('flex');
  document.getElementById('auth-screen').classList.remove('hidden');
  document.getElementById('login-user').value = '';
  document.getElementById('login-pass').value = '';
  document.title = 'vxnniSpot';
  UI.toast('Sesión cerrada', 'info');
}

function showUserMenu() {
  document.getElementById('user-menu')?.classList.remove('hidden');
  document.getElementById('user-menu')?.classList.add('flex');
}
function closeUserMenu() {
  document.getElementById('user-menu')?.classList.add('hidden');
  document.getElementById('user-menu')?.classList.remove('flex');
}

// ══════════════════════════════════════════════
// NAVIGATION / ROUTING
// ══════════════════════════════════════════════
function navigate(page) {
  AppState.currentPage = page;

  // Hide all pages
  document.querySelectorAll('.page-content').forEach(el => el.classList.add('hidden'));
  document.getElementById(`page-${page}`)?.classList.remove('hidden');

  // Update nav active states
  document.querySelectorAll('.nav-item, .mobile-nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.page === page);
  });

  // Render page content
  const renderer = { home: Pages.home, search: Pages.search, library: Pages.library, liked: Pages.liked };
  renderer[page]?.();
}

// ══════════════════════════════════════════════
// PAGES
// ══════════════════════════════════════════════
const Pages = {

  // ── HOME ──────────────────────────────────────────────────────────────
  async home() {
    const page = document.getElementById('page-home');
    if (!page) return;

    const user = AppState.getUser();
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Buenos días' : hour < 18 ? 'Buenas tardes' : 'Buenas noches';

    page.innerHTML = `
      <div class="mb-8">
        <h1 class="font-display font-800 text-2xl md:text-3xl text-vx-text">
          ${greeting}<span class="gradient-text">${user ? `, ${user.username}` : ''}</span>
        </h1>
        <p class="text-vx-muted font-mono text-sm mt-1">¿Qué quieres escuchar hoy?</p>
      </div>

      ${!navigator.onLine ? `<div class="offline-badge mb-6"><svg class="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><path d="M1 1l22 22-1.41 1.41-3.5-3.5A10.96 10.96 0 0 1 12 23C6.48 23 2 18.52 2 13c0-2.64.93-5.06 2.47-6.95L1 2.41 2.41 1zm11 18c1.77 0 3.4-.57 4.73-1.52L5.52 6.27A8.97 8.97 0 0 0 4 13c0 4.97 4.02 9 9 9z"/></svg>Modo sin conexión</div>` : ''}

      <!-- Recientes -->
      <section id="section-recent" class="mb-8">
        <div class="section-header">
          <h2 class="section-title">Reproducidos recientemente</h2>
        </div>
        <div id="recent-list" class="space-y-1"></div>
      </section>

      <!-- Trending -->
      <section id="section-trending">
        <div class="section-header">
          <h2 class="section-title">Tendencias 🔥</h2>
        </div>
        <div id="trending-grid" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3"></div>
      </section>
    `;

    // Load recent
    const recentEl = document.getElementById('recent-list');
    if (user) {
      const history = await DB.getHistory(user.id).catch(() => []);
      if (history.length) {
        recentEl.innerHTML = '';
        const queue = history.map(h => h.track);
        history.slice(0,6).forEach((h,i) => recentEl.appendChild(UI.trackCard(h.track, i, queue)));
      } else {
        recentEl.innerHTML = '<p class="text-vx-muted text-sm font-mono px-3">Nada aún — ¡empieza a escuchar!</p>';
      }
    }

    // Load trending
    const trendingEl = document.getElementById('trending-grid');
    trendingEl.appendChild(UI.skeletonGrid(8));
    try {
      const trending = await YouTube.getTrending({ regionCode: 'MX' });
      trendingEl.innerHTML = '';
      if (trending.length) {
        trending.slice(0,16).forEach((t,i) => trendingEl.appendChild(UI.gridCard(t, i, trending)));
      } else {
        trendingEl.innerHTML = '<p class="text-vx-muted text-sm font-mono col-span-full px-3">Sin conexión o sin resultados</p>';
      }
    } catch (err) {
      trendingEl.innerHTML = `<p class="text-red-400 text-sm font-mono col-span-full px-3">${err.message}</p>`;
    }
  },

  // ── SEARCH ────────────────────────────────────────────────────────────
  async search(initialQuery = '') {
    const page = document.getElementById('page-search');
    if (!page) return;

    page.innerHTML = `
      <h1 class="font-display font-800 text-2xl mb-5">Buscar</h1>

      <!-- Search Bar -->
      <div class="search-bar-wrap mb-4">
        <div class="search-icon">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
        </div>
        <input id="main-search-input"
               class="vx-input search-input"
               type="text"
               placeholder="Canciones, videos, artistas..."
               value="${UI.escapeHtml(initialQuery)}"
               autocomplete="off"
        />
      </div>

      <!-- Category Chips -->
      <div class="flex gap-2 overflow-x-auto pb-3 mb-5 scrollbar-hide" style="scrollbar-width:none">
        ${['Todo','Música','Videos','Pop','Reggaeton','Rock','Electronic','Hip-Hop','Cumbia','Banda'].map((c,i) =>
          `<button class="chip ${i===0?'active':''}" onclick="searchCategory('${c}', this)">${c}</button>`
        ).join('')}
      </div>

      <!-- Results -->
      <div id="search-results" class="space-y-1"></div>
    `;

    const input = document.getElementById('main-search-input');
    let searchTimeout = null;

    input?.addEventListener('input', () => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => runSearch(input.value.trim()), 400);
    });

    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { clearTimeout(searchTimeout); runSearch(input.value.trim()); }
    });

    if (initialQuery) { runSearch(initialQuery); }
    else { showSearchPlaceholder(); }
  },

  // ── LIBRARY ───────────────────────────────────────────────────────────
  async library() {
    const page = document.getElementById('page-library');
    if (!page) return;
    const user = AppState.getUser();

    page.innerHTML = `
      <div class="flex items-center justify-between mb-6">
        <h1 class="font-display font-800 text-2xl">Tu biblioteca</h1>
        <button onclick="showCreatePlaylist()" class="vx-btn-primary text-sm px-4 py-2">+ Nueva playlist</button>
      </div>
      <div id="library-playlists" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3"></div>
    `;

    if (!user || user.id === 0) {
      document.getElementById('library-playlists').appendChild(
        UI.emptyState({
          icon: `<svg class="w-7 h-7 text-vx-muted" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`,
          title: 'Inicia sesión para ver tu biblioteca',
          subtitle: 'Guarda tus playlists y canciones favoritas',
        })
      );
      return;
    }

    const playlists = await DB.getUserPlaylists(user.id).catch(() => []);
    const grid = document.getElementById('library-playlists');
    if (!playlists.length) {
      grid.appendChild(UI.emptyState({
        icon: `<svg class="w-7 h-7 text-vx-muted" fill="currentColor" viewBox="0 0 24 24"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>`,
        title: 'No tienes playlists aún',
        subtitle: 'Crea tu primera playlist para organizar tu música',
        action: { label: 'Crear playlist', fn: 'showCreatePlaylist' },
      }));
    } else {
      playlists.sort((a,b) => b.updatedAt - a.updatedAt)
               .forEach(pl => grid.appendChild(UI.playlistCard(pl)));
    }
  },

  // ── LIKED ─────────────────────────────────────────────────────────────
  async liked() {
    const page = document.getElementById('page-liked');
    if (!page) return;
    const user = AppState.getUser();

    page.innerHTML = `
      <div class="flex items-center gap-4 mb-6">
        <div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-vx-pink to-vx-accent flex items-center justify-center flex-shrink-0" style="box-shadow:0 0 30px #f472b640">
          <svg class="w-7 h-7 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
        </div>
        <div>
          <h1 class="font-display font-800 text-2xl gradient-text">Canciones que te gustan</h1>
          <p id="liked-count" class="text-vx-muted text-sm font-mono">...</p>
        </div>
      </div>
      <div id="liked-list" class="space-y-1"></div>
    `;

    if (!user || user.id === 0) {
      document.getElementById('liked-list').appendChild(
        UI.emptyState({
          icon: `<svg class="w-7 h-7 text-vx-muted" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`,
          title: 'Inicia sesión para ver tus favoritos',
          subtitle: '',
        })
      );
      return;
    }

    const liked = await DB.getLikedSongs(user.id).catch(() => []);
    document.getElementById('liked-count').textContent = `${liked.length} canción${liked.length !== 1 ? 'es' : ''}`;

    const list = document.getElementById('liked-list');
    if (!liked.length) {
      list.appendChild(UI.emptyState({
        icon: `<svg class="w-7 h-7 text-vx-muted" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`,
        title: 'Todavía no hay canciones guardadas',
        subtitle: 'Cuando des ♥ a una canción aparecerá aquí',
        action: { label: 'Explorar música', fn: "() => navigate('search')" },
      }));
    } else {
      const queue = liked.map(l => l.track);
      liked.sort((a,b) => b.likedAt - a.likedAt)
           .forEach((l,i) => list.appendChild(UI.trackCard(l.track, i, queue)));
    }
  },

  // ── PLAYLIST DETAIL ───────────────────────────────────────────────────
  async playlistDetail(playlistId) {
    AppState.currentPlaylistId = playlistId;
    navigate('playlist');

    const page = document.getElementById('page-playlist');
    if (!page) return;
    UI.loading(page);

    const pl = await DB.getPlaylist(playlistId).catch(() => null);
    if (!pl) { UI.toast('Playlist no encontrada', 'error'); navigate('library'); return; }

    const totalDur = pl.tracks?.reduce((acc,t) => acc + (t.duration || 0), 0) || 0;
    const durStr = totalDur ? `${Math.floor(totalDur/60)} min` : '';

    page.innerHTML = `
      <!-- Header -->
      <div class="flex items-end gap-5 mb-8 flex-wrap">
        <div class="w-32 h-32 rounded-2xl overflow-hidden flex-shrink-0 relative" style="box-shadow:0 10px 40px #00000080">
          ${pl.coverUrl
            ? `<img src="${UI.escapeHtml(pl.coverUrl)}" class="w-full h-full object-cover" />`
            : `<div class="w-full h-full bg-gradient-to-br from-vx-accent/30 to-vx-pink/30 flex items-center justify-center"><svg class="w-14 h-14 text-vx-accent/50" fill="currentColor" viewBox="0 0 24 24"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg></div>`
          }
        </div>
        <div class="flex-1 min-w-0">
          <p class="text-xs font-mono text-vx-muted uppercase tracking-widest mb-1">Playlist</p>
          <h1 class="font-display font-800 text-2xl md:text-3xl text-vx-text mb-1">${UI.escapeHtml(pl.name)}</h1>
          ${pl.description ? `<p class="text-vx-muted text-sm font-body mb-2">${UI.escapeHtml(pl.description)}</p>` : ''}
          <p class="text-xs font-mono text-vx-muted">${pl.tracks?.length || 0} canciones${durStr ? ` · ${durStr}` : ''}</p>
        </div>
      </div>

      <!-- Actions -->
      <div class="flex items-center gap-3 mb-6">
        ${pl.tracks?.length ? `<button onclick="playAllPlaylist(${playlistId})" class="vx-btn-primary px-6">▶ Reproducir todo</button>` : ''}
        <button onclick="confirmDeletePlaylist(${playlistId})" class="vx-btn-ghost text-sm px-4 text-red-400 border-red-400/30 hover:border-red-400/60">Eliminar playlist</button>
      </div>

      <!-- Tracks -->
      <div id="playlist-track-list" class="space-y-1"></div>
    `;

    const list = document.getElementById('playlist-track-list');
    if (!pl.tracks?.length) {
      list.appendChild(UI.emptyState({
        icon: `<svg class="w-7 h-7 text-vx-muted" fill="currentColor" viewBox="0 0 24 24"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>`,
        title: 'Playlist vacía',
        subtitle: 'Busca canciones y agrégalas aquí',
        action: { label: 'Buscar música', fn: "() => navigate('search')" },
      }));
    } else {
      pl.tracks.forEach((t,i) => list.appendChild(UI.trackCard(t, i, pl.tracks, { showRemove: true, playlistId })));
    }

    UI.renderSidebarPlaylists();
  },
};

// ══════════════════════════════════════════════
// SEARCH HELPERS
// ══════════════════════════════════════════════
let currentCategory = 'Todo';

async function runSearch(query) {
  if (!query) { showSearchPlaceholder(); return; }

  const results = document.getElementById('search-results');
  if (!results) return;
  results.innerHTML = '';
  results.appendChild(UI.skeletonTrackList(6));

  try {
    const fullQuery = currentCategory !== 'Todo' ? `${query} ${currentCategory}` : query;
    const tracks = await YouTube.search(fullQuery, { maxResults: 20 });
    results.innerHTML = '';

    if (!tracks.length) {
      results.appendChild(UI.emptyState({
        icon: `<svg class="w-7 h-7 text-vx-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>`,
        title: 'Sin resultados',
        subtitle: `No se encontró nada para "${query}"`,
      }));
    } else {
      tracks.forEach((t,i) => results.appendChild(UI.trackCard(t, i, tracks)));
    }
  } catch (err) {
    results.innerHTML = '';
    const errEl = document.createElement('div');
    errEl.className = 'bg-red-400/10 border border-red-400/30 rounded-xl p-4 text-red-400 text-sm font-mono';
    errEl.innerHTML = `
      <p class="font-600 mb-1">Error al buscar</p>
      <p>${UI.escapeHtml(err.message)}</p>
      ${err.message.includes('API') ? '<p class="mt-2 text-xs opacity-70">💡 Configura tu API key de YouTube en js/youtube.js</p>' : ''}
    `;
    results.appendChild(errEl);
  }
}

function showSearchPlaceholder() {
  const results = document.getElementById('search-results');
  if (!results) return;
  const genres = [
    { label: 'Pop', emoji: '🎤', q: 'pop hits 2024' },
    { label: 'Reggaeton', emoji: '🎵', q: 'reggaeton 2024' },
    { label: 'Rock', emoji: '🎸', q: 'rock en español' },
    { label: 'Electronic', emoji: '🎹', q: 'electronic music 2024' },
    { label: 'Hip-Hop', emoji: '🎙️', q: 'hip hop 2024' },
    { label: 'Cumbia', emoji: '💃', q: 'cumbia hits' },
  ];
  results.innerHTML = `
    <p class="text-vx-muted text-sm font-mono mb-4">Explorar por género</p>
    <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
      ${genres.map(g => `
        <button onclick="searchGenre('${g.q}')" class="bg-vx-card border border-vx-border rounded-xl p-5 text-left hover:border-vx-accent transition-all group">
          <div class="text-2xl mb-2">${g.emoji}</div>
          <p class="font-display font-600 text-sm text-vx-text">${g.label}</p>
        </button>
      `).join('')}
    </div>
  `;
}

function searchGenre(query) {
  const input = document.getElementById('main-search-input');
  if (input) input.value = query;
  runSearch(query);
}

function searchCategory(cat, btn) {
  currentCategory = cat;
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  btn?.classList.add('active');
  const input = document.getElementById('main-search-input');
  if (input?.value) runSearch(input.value);
}

// ══════════════════════════════════════════════
// PLAYLIST MANAGEMENT
// ══════════════════════════════════════════════
function showCreatePlaylist() {
  document.getElementById('playlist-modal')?.classList.remove('hidden');
  document.getElementById('playlist-modal')?.classList.add('flex');
  document.getElementById('playlist-name-input')?.focus();
}

function closePlaylistModal() {
  document.getElementById('playlist-modal')?.classList.add('hidden');
  document.getElementById('playlist-modal')?.classList.remove('flex');
  document.getElementById('playlist-name-input').value = '';
  document.getElementById('playlist-desc-input').value = '';
}

async function createPlaylist() {
  const user = AppState.getUser();
  if (!user) { UI.toast('Inicia sesión primero', 'info'); return; }

  const name = document.getElementById('playlist-name-input')?.value?.trim();
  const desc = document.getElementById('playlist-desc-input')?.value?.trim();

  if (!name) { UI.toast('Ingresa un nombre', 'error'); return; }

  try {
    const pl = await DB.createPlaylist({ userId: user.id, name, description: desc });
    closePlaylistModal();
    UI.toast(`Playlist "${name}" creada`, 'success');
    UI.renderSidebarPlaylists();
    Pages.playlistDetail(pl.id);
  } catch (err) {
    UI.toast(err.message, 'error');
  }
}

async function playAllPlaylist(playlistId) {
  const pl = await DB.getPlaylist(playlistId).catch(() => null);
  if (!pl?.tracks?.length) { UI.toast('Playlist vacía', 'info'); return; }
  Player.setQueue(pl.tracks, 0);
  Player.playTrack(pl.tracks[0], pl.tracks, 0);
}

async function removeFromPlaylistUI(playlistId, videoId) {
  try {
    await DB.removeTrackFromPlaylist(+playlistId, videoId);
    UI.toast('Canción eliminada', 'info');
    Pages.playlistDetail(+playlistId);
    UI.renderSidebarPlaylists();
  } catch (err) {
    UI.toast(err.message, 'error');
  }
}

async function confirmDeletePlaylist(playlistId) {
  if (!confirm('¿Eliminar esta playlist? Esta acción no se puede deshacer.')) return;
  try {
    await DB.deletePlaylist(playlistId);
    UI.toast('Playlist eliminada', 'info');
    UI.renderSidebarPlaylists();
    navigate('library');
  } catch (err) {
    UI.toast(err.message, 'error');
  }
}

// ══════════════════════════════════════════════
// THREE.JS BACKGROUND
// ══════════════════════════════════════════════
function setupThreeBackground() {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas || !window.THREE) return;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene  = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.z = 30;

  // Particle system
  const geometry = new THREE.BufferGeometry();
  const count    = 1500;
  const positions = new Float32Array(count * 3);
  const sizes     = new Float32Array(count);
  const colors    = new Float32Array(count * 3);

  const colorPalette = [
    new THREE.Color(0xc084fc), // accent purple
    new THREE.Color(0xf472b6), // pink
    new THREE.Color(0x38bdf8), // sky blue
    new THREE.Color(0xa78bfa), // violet
  ];

  for (let i = 0; i < count; i++) {
    positions[i*3]   = (Math.random() - 0.5) * 120;
    positions[i*3+1] = (Math.random() - 0.5) * 120;
    positions[i*3+2] = (Math.random() - 0.5) * 60;
    sizes[i] = Math.random() * 2 + 0.5;
    const c = colorPalette[Math.floor(Math.random() * colorPalette.length)];
    colors[i*3] = c.r; colors[i*3+1] = c.g; colors[i*3+2] = c.b;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('size',     new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('color',    new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 0.4,
    vertexColors: true,
    transparent: true,
    opacity: 0.7,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geometry, material);
  scene.add(points);

  // Subtle audio-reactive movement via CSS
  let frameId;
  let t = 0;

  function animate() {
    frameId = requestAnimationFrame(animate);
    t += 0.001;
    points.rotation.y  =  Math.sin(t * 0.5) * 0.1;
    points.rotation.x  =  Math.cos(t * 0.3) * 0.05;
    material.opacity   = 0.5 + Math.sin(t) * 0.1;
    renderer.render(scene, camera);
  }
  animate();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

// ══════════════════════════════════════════════
// AUTH BACKGROUND (Three.js on auth screen)
// ══════════════════════════════════════════════
function setupAuthBackground() {
  const canvas = document.getElementById('auth-canvas');
  if (!canvas || !window.THREE) return;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true });
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene  = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
  camera.position.z = 40;

  // Create rings
  for (let i = 0; i < 5; i++) {
    const geo = new THREE.TorusGeometry(8 + i * 4, 0.05, 8, 100);
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xc084fc : 0xf472b6,
      transparent: true, opacity: 0.15 - i * 0.02,
    });
    const torus = new THREE.Mesh(geo, mat);
    torus.rotation.x = Math.random() * Math.PI;
    torus.rotation.y = Math.random() * Math.PI;
    torus.userData.speed = 0.002 + Math.random() * 0.003;
    scene.add(torus);
  }

  function animate() {
    requestAnimationFrame(animate);
    scene.children.forEach(obj => {
      obj.rotation.x += obj.userData.speed || 0.001;
      obj.rotation.y += (obj.userData.speed || 0.001) * 0.7;
    });
    renderer.render(scene, camera);
  }
  animate();
}

// ══════════════════════════════════════════════
// CONNECTIVITY MONITORING
// ══════════════════════════════════════════════
function setupConnectivity() {
  const indicators = ['online-indicator', 'online-indicator-sidebar'];

  function update() {
    const online = navigator.onLine;
    indicators.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.toggle('bg-vx-green', online);
        el.classList.toggle('bg-yellow-400', !online);
        el.title = online ? 'Online' : 'Sin conexión';
      }
    });
    if (!online) {
      UI.toast('Sin conexión a internet — modo offline activo', 'info', 5000);
    } else {
      UI.toast('Conexión restaurada', 'success', 2000);
    }
  }

  window.addEventListener('online',  update);
  window.addEventListener('offline', update);
}

// ══════════════════════════════════════════════
// PWA — SERVICE WORKER
// ══════════════════════════════════════════════
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js')
    .then(reg => console.log('[SW] Registered', reg.scope))
    .catch(err => console.warn('[SW] Registration failed', err));
}

// ══════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', async () => {
  registerSW();
  setupAuthBackground();
  setupConnectivity();

  // Auto-login from last session
  try {
    const lastUser = await DB.getSetting('lastUser');
    if (lastUser) {
      const user = JSON.parse(lastUser);
      if (user?.username) {
        setCurrentUser(user);
        enterApp();
        return;
      }
    }
  } catch { /* fresh start */ }

  // Handle keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.code === 'Space') { e.preventDefault(); Player.togglePlay(); }
    if (e.code === 'ArrowRight' && e.metaKey) Player.nextTrack();
    if (e.code === 'ArrowLeft'  && e.metaKey) Player.prevTrack();
  });

  // Close modals on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      Player.closeVideoModal();
      closePlaylistModal();
      UI.closeAddToPlaylist();
      closeUserMenu();
    }
  });
});
