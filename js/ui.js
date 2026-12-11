/**
 * vxnniSpot — UI Module
 * Renders all dynamic content: track cards, grid cards, skeletons, toasts, modals.
 */

const UI = (() => {

  // ── TOAST NOTIFICATIONS ───────────────────────────────────────────────
  function toast(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const icons = {
      success: `<svg class="w-4 h-4 text-vx-green flex-shrink-0" fill="currentColor" viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>`,
      error:   `<svg class="w-4 h-4 text-red-400 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>`,
      info:    `<svg class="w-4 h-4 text-vx-accent flex-shrink-0" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>`,
    };

    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `${icons[type] || icons.info}<span class="font-body text-vx-text">${escapeHtml(message)}</span>`;
    container.appendChild(el);

    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      el.style.transition = 'all 0.3s ease';
      setTimeout(() => el.remove(), 300);
    }, duration);
  }

  // ── TRACK CARD ────────────────────────────────────────────────────────
  function trackCard(track, index, queue, opts = {}) {
    const { showIndex = false, playlistId = null, showRemove = false } = opts;
    const isVid = track.isVideo;

    const el = document.createElement('div');
    el.className = 'track-card group';
    el.dataset.videoId = track.videoId;

    el.innerHTML = `
      <div class="relative flex-shrink-0">
        <img class="track-thumb" src="${escapeHtml(track.thumbnail || '')}"
             alt="${escapeHtml(track.title)}"
             onerror="this.src='data:image/svg+xml,<svg xmlns=\\'http://www.w3.org/2000/svg\\'><rect width=\\'48\\' height=\\'48\\' fill=\\'%231e1e2e\\'/></svg>'" />
        <div class="absolute inset-0 rounded-[10px] bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
          <svg class="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
        </div>
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2">
          <p class="text-sm font-display font-600 truncate text-vx-text">${escapeHtml(track.title)}</p>
          <span class="track-type-badge ${isVid ? 'badge-video' : 'badge-music'} flex-shrink-0">${isVid ? 'VIDEO' : 'MUSIC'}</span>
        </div>
        <p class="text-xs font-mono text-vx-muted truncate mt-0.5">${escapeHtml(track.artist || 'Desconocido')}</p>
      </div>
      <div class="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
        ${showRemove && playlistId ? `
          <button class="vx-btn-icon" onclick="event.stopPropagation(); removeFromPlaylistUI('${playlistId}','${escapeHtml(track.videoId)}')" title="Quitar">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>` : ''}
        <button class="vx-btn-icon" onclick="event.stopPropagation(); showContextMenu(event, ${JSON.stringify(JSON.stringify(track))})" title="Más opciones">
          <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>
        </button>
      </div>
    `;

    el.addEventListener('click', () => Player.playTrack(track, queue, index));
    return el;
  }

  // ── GRID CARD ─────────────────────────────────────────────────────────
  function gridCard(track, index, queue) {
    const el = document.createElement('div');
    el.className = 'grid-card group';
    el.dataset.videoId = track.videoId;

    el.innerHTML = `
      <div class="relative">
        <img class="grid-card-thumb" src="${escapeHtml(track.thumbnail || '')}"
             alt="${escapeHtml(track.title)}"
             onerror="this.src='data:image/svg+xml,<svg xmlns=\\'http://www.w3.org/2000/svg\\'><rect width=\\'200\\' height=\\'200\\' fill=\\'%231e1e2e\\'/></svg>'" />
        <div class="absolute inset-0 rounded-[10px] bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
          <div class="w-10 h-10 rounded-full bg-vx-accent/90 flex items-center justify-center" style="box-shadow:0 0 20px #c084fc80">
            <svg class="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
          </div>
        </div>
      </div>
      <p class="text-sm font-display font-600 truncate text-vx-text">${escapeHtml(track.title)}</p>
      <p class="text-xs font-mono text-vx-muted truncate mt-0.5">${escapeHtml(track.artist || '')}</p>
    `;

    el.addEventListener('click', () => Player.playTrack(track, queue, index));
    return el;
  }

  // ── PLAYLIST CARD ─────────────────────────────────────────────────────
  function playlistCard(playlist) {
    const cover = playlist.coverUrl || playlist.tracks?.[0]?.thumbnail || '';
    const count = playlist.tracks?.length || 0;

    const el = document.createElement('div');
    el.className = 'grid-card group cursor-pointer';

    el.innerHTML = `
      <div class="relative">
        ${cover
          ? `<img class="grid-card-thumb" src="${escapeHtml(cover)}" alt="${escapeHtml(playlist.name)}" />`
          : `<div class="grid-card-thumb bg-gradient-to-br from-vx-accent/20 to-vx-pink/20 flex items-center justify-center">
               <svg class="w-12 h-12 text-vx-accent/40" fill="currentColor" viewBox="0 0 24 24"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>
             </div>`
        }
        <div class="absolute inset-0 rounded-[10px] bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
          <div class="w-10 h-10 rounded-full bg-vx-accent/90 flex items-center justify-center">
            <svg class="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
          </div>
        </div>
      </div>
      <p class="text-sm font-display font-600 truncate text-vx-text">${escapeHtml(playlist.name)}</p>
      <p class="text-xs font-mono text-vx-muted mt-0.5">${count} canción${count !== 1 ? 'es' : ''}</p>
    `;

    el.addEventListener('click', () => Pages.playlistDetail(playlist.id));
    return el;
  }

  // ── SKELETON LOADERS ─────────────────────────────────────────────────
  function skeletonTrackList(count = 8) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.className = 'flex items-center gap-3 p-3';
      el.innerHTML = `
        <div class="skeleton w-12 h-12 rounded-[10px] flex-shrink-0"></div>
        <div class="flex-1 space-y-2">
          <div class="skeleton h-3.5 rounded-full" style="width:${55 + Math.random()*30}%"></div>
          <div class="skeleton h-3 rounded-full" style="width:${30 + Math.random()*25}%"></div>
        </div>
      `;
      frag.appendChild(el);
    }
    return frag;
  }

  function skeletonGrid(count = 8) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.className = 'bg-vx-card border border-vx-border rounded-2xl p-3 space-y-2';
      el.innerHTML = `
        <div class="skeleton w-full rounded-[10px]" style="padding-top:100%"></div>
        <div class="skeleton h-3.5 rounded-full" style="width:80%"></div>
        <div class="skeleton h-3 rounded-full"   style="width:50%"></div>
      `;
      frag.appendChild(el);
    }
    return frag;
  }

  // ── CONTEXT MENU ─────────────────────────────────────────────────────
  let activeContextMenu = null;

  function showContextMenu(e, trackJson) {
    e.preventDefault();
    e.stopPropagation();
    removeContextMenu();

    const track = JSON.parse(trackJson);
    const user  = AppState.getUser();

    const menu = document.createElement('div');
    menu.className = 'context-menu';
    menu.style.left = `${Math.min(e.clientX, window.innerWidth - 200)}px`;
    menu.style.top  = `${Math.min(e.clientY, window.innerHeight - 200)}px`;

    const items = [
      {
        icon: `<svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>`,
        label: 'Reproducir',
        action: () => Player.playTrack(track),
      },
      {
        icon: `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>`,
        label: 'Añadir a Me gusta',
        action: async () => {
          if (!user) { toast('Inicia sesión primero', 'info'); return; }
          try { await DB.likeTrack(user.id, track); toast('Añadido a Me gusta ♥', 'success'); }
          catch(err) { toast(err.message, 'error'); }
        }
      },
      {
        icon: `<svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>`,
        label: 'Añadir a playlist',
        action: () => { if (!user) { toast('Inicia sesión primero','info'); return; } showAddToPlaylist(track); }
      },
    ];

    items.forEach(item => {
      const el = document.createElement('div');
      el.className = `context-menu-item ${item.cls || ''}`;
      el.innerHTML = `${item.icon}<span>${item.label}</span>`;
      el.addEventListener('click', () => { item.action(); removeContextMenu(); });
      menu.appendChild(el);
    });

    document.body.appendChild(menu);
    activeContextMenu = menu;
    setTimeout(() => document.addEventListener('click', removeContextMenu, { once: true }), 0);
  }

  function removeContextMenu() {
    if (activeContextMenu) { activeContextMenu.remove(); activeContextMenu = null; }
  }

  // ── ADD TO PLAYLIST MODAL ─────────────────────────────────────────────
  let pendingAddTrack = null;

  async function showAddToPlaylist(track) {
    pendingAddTrack = track;
    const user = AppState.getUser();
    if (!user) return;

    const playlists = await DB.getUserPlaylists(user.id).catch(() => []);
    const modal   = document.getElementById('add-to-playlist-modal');
    const picker  = document.getElementById('playlist-picker');
    if (!modal || !picker) return;

    picker.innerHTML = '';
    if (!playlists.length) {
      picker.innerHTML = `<div class="empty-state py-8"><p class="text-vx-muted text-sm font-mono">No tienes playlists aún</p>
        <button onclick="closeAddToPlaylist(); showCreatePlaylist();" class="vx-btn-primary mt-3 text-xs px-4 py-2">Crear playlist</button></div>`;
    } else {
      playlists.forEach(pl => {
        const el = document.createElement('div');
        el.className = 'flex items-center gap-3 p-3 rounded-xl hover:bg-vx-border cursor-pointer transition-colors';
        el.innerHTML = `
          <div class="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-vx-border">
            ${pl.coverUrl ? `<img src="${escapeHtml(pl.coverUrl)}" class="w-full h-full object-cover" />` : `<div class="w-full h-full bg-gradient-to-br from-vx-accent/20 to-vx-pink/20"></div>`}
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-display font-600 truncate">${escapeHtml(pl.name)}</p>
            <p class="text-xs text-vx-muted font-mono">${pl.tracks?.length || 0} canciones</p>
          </div>
        `;
        el.addEventListener('click', async () => {
          try {
            await DB.addTrackToPlaylist(pl.id, pendingAddTrack);
            toast(`Añadido a "${pl.name}"`, 'success');
            closeAddToPlaylist();
            renderSidebarPlaylists();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
        picker.appendChild(el);
      });
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeAddToPlaylist() {
    const modal = document.getElementById('add-to-playlist-modal');
    if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    pendingAddTrack = null;
  }

  // ── SIDEBAR PLAYLISTS ─────────────────────────────────────────────────
  async function renderSidebarPlaylists() {
    const user = AppState.getUser();
    const container = document.getElementById('sidebar-playlists');
    if (!container) return;

    container.innerHTML = '';
    if (!user) return;

    const playlists = await DB.getUserPlaylists(user.id).catch(() => []);
    const sorted    = playlists.sort((a,b) => b.updatedAt - a.updatedAt);

    sorted.forEach(pl => {
      const el = document.createElement('div');
      el.className = `playlist-sidebar-item ${AppState.currentPlaylistId === pl.id ? 'active' : ''}`;
      el.innerHTML = `
        <div class="w-8 h-8 rounded-lg overflow-hidden flex-shrink-0 bg-vx-border">
          ${pl.coverUrl ? `<img src="${escapeHtml(pl.coverUrl)}" class="w-full h-full object-cover" />` : `<div class="w-full h-full bg-gradient-to-br from-vx-accent/20 to-vx-pink/20"></div>`}
        </div>
        <div class="flex-1 min-w-0">
          <p class="text-xs font-display font-600 truncate">${escapeHtml(pl.name)}</p>
          <p class="text-xs font-mono text-vx-muted">${pl.tracks?.length || 0}</p>
        </div>
      `;
      el.addEventListener('click', () => Pages.playlistDetail(pl.id));
      container.appendChild(el);
    });
  }

  // ── EMPTY STATES ──────────────────────────────────────────────────────
  function emptyState({ icon, title, subtitle, action }) {
    const el = document.createElement('div');
    el.className = 'empty-state';
    el.innerHTML = `
      <div class="empty-state-icon">${icon}</div>
      <p class="font-display font-700 text-base text-vx-text">${escapeHtml(title)}</p>
      <p class="text-vx-muted text-sm font-body max-w-xs">${escapeHtml(subtitle)}</p>
      ${action ? `<button onclick="${action.fn}()" class="vx-btn-primary mt-2 text-sm px-5 py-2">${escapeHtml(action.label)}</button>` : ''}
    `;
    return el;
  }

  // ── HELPERS ───────────────────────────────────────────────────────────
  function escapeHtml(str) {
    if (typeof str !== 'string') return String(str || '');
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  function loading(container, msg = 'Cargando...') {
    container.innerHTML = `
      <div class="flex flex-col items-center justify-center py-16 gap-4">
        <div class="spinner"></div>
        <p class="text-vx-muted text-sm font-mono">${escapeHtml(msg)}</p>
      </div>
    `;
  }

  return {
    toast, trackCard, gridCard, playlistCard,
    skeletonTrackList, skeletonGrid,
    showContextMenu, removeContextMenu,
    showAddToPlaylist, closeAddToPlaylist,
    renderSidebarPlaylists, emptyState, loading, escapeHtml,
  };
})();

// Global helpers for HTML onclick
function showContextMenu(e, trackJson)  { UI.showContextMenu(e, trackJson); }
function closeAddToPlaylist()           { UI.closeAddToPlaylist(); }
function mobileSearchToggle() {
  navigate('search');
  setTimeout(() => document.getElementById('main-search-input')?.focus(), 300);
}
