/**
 * vxnniSpot — Player Module
 * Manages the playback queue, mini-player state, and YT IFrame integration.
 */

const Player = (() => {
  // ── State ────────────────────────────────────────────────────────────
  let queue        = [];
  let queueIndex   = -1;
  let isPlaying    = false;
  let isShuffle    = false;
  let currentTrack = null;
  let volume       = 80;
  let progressTimer = null;
  let videoModalOpen = false;

  // ── Init ─────────────────────────────────────────────────────────────
  function init() {
    YTPlayer.loadAPI();

    YTPlayer.onState((state) => {
      const S = window.YT?.PlayerState;
      if (!S) return;
      switch (state) {
        case S.PLAYING:
          isPlaying = true;
          updatePlayBtn(true);
          startProgressTimer();
          showWaveBars(true);
          break;
        case S.PAUSED:
          isPlaying = false;
          updatePlayBtn(false);
          stopProgressTimer();
          showWaveBars(false);
          break;
        case S.ENDED:
          stopProgressTimer();
          showWaveBars(false);
          nextTrack();
          break;
        case S.BUFFERING:
          // Show subtle loading state
          break;
        case S.CUED:
          YTPlayer.play();
          break;
      }
    });

    YTPlayer.onError((msg) => {
      UI.toast(msg, 'error');
      // Try next track if error
      setTimeout(() => nextTrack(), 1500);
    });

    // Load saved volume
    DB.getSetting('volume').then(v => {
      if (v != null) {
        volume = +v;
        const slider = document.getElementById('volume-slider');
        if (slider) slider.value = volume;
        YTPlayer.setVol(volume);
      }
    }).catch(() => {});

    // Restore last track state
    restoreSession();
  }

  // ── Playback ─────────────────────────────────────────────────────────
  async function playTrack(track, newQueue = null, startIndex = 0) {
    if (!track?.videoId) { UI.toast('Pista inválida', 'error'); return; }

    if (newQueue) {
      queue      = newQueue;
      queueIndex = startIndex;
    } else if (!queue.find(t => t.videoId === track.videoId)) {
      queue.push(track);
      queueIndex = queue.length - 1;
    } else {
      queueIndex = queue.findIndex(t => t.videoId === track.videoId);
    }

    currentTrack = track;
    updateMiniPlayer(track);
    showMiniPlayer();
    saveSession(track);

    if (!navigator.onLine) {
      handleOfflinePlayback(track);
      return;
    }

    // Open video modal if it was already open
    if (videoModalOpen) {
      openVideoModal(track);
    }

    YTPlayer.cueVideo(track.videoId);
    YTPlayer.setVol(volume);

    // Cache track info for offline
    await DB.cacheTrack(track).catch(() => {});

    // Add to history
    const user = AppState.getUser();
    if (user) {
      await DB.addToHistory(user.id, track).catch(() => {});
    }

    // Update like button state
    updateLikeBtn(track.videoId);

    // Mark playing card
    document.querySelectorAll('.track-card').forEach(el => {
      el.classList.toggle('playing', el.dataset.videoId === track.videoId);
    });
  }

  function handleOfflinePlayback(track) {
    UI.toast('Sin conexión — reproducción limitada', 'info');
    isPlaying = true;
    updatePlayBtn(true);
    showWaveBars(true);
    updateMiniPlayer(track);
    // In offline mode we can only show the track info + thumbnail
    // Full audio would require downloading the audio stream first
  }

  function togglePlay() {
    if (!currentTrack) return;
    if (!navigator.onLine) {
      isPlaying = !isPlaying;
      updatePlayBtn(isPlaying);
      showWaveBars(isPlaying);
      return;
    }
    if (isPlaying) { YTPlayer.pause(); } else { YTPlayer.play(); }
  }

  function nextTrack() {
    if (!queue.length) return;
    if (isShuffle) {
      queueIndex = Math.floor(Math.random() * queue.length);
    } else {
      queueIndex = (queueIndex + 1) % queue.length;
    }
    playTrack(queue[queueIndex]);
  }

  function prevTrack() {
    if (!queue.length) return;
    const time = YTPlayer.getTime();
    if (time > 3) { YTPlayer.seek(0); return; }
    queueIndex = queueIndex > 0 ? queueIndex - 1 : queue.length - 1;
    playTrack(queue[queueIndex]);
  }

  function toggleShuffle() {
    isShuffle = !isShuffle;
    const btn = document.getElementById('shuffle-btn');
    if (btn) {
      btn.classList.toggle('text-vx-accent', isShuffle);
      btn.classList.toggle('text-vx-muted',  !isShuffle);
    }
    UI.toast(isShuffle ? 'Aleatorio activado' : 'Aleatorio desactivado', 'info');
  }

  function seekTo(e) {
    const bar = document.getElementById('progress-bar-container');
    if (!bar || !currentTrack) return;
    const rect = bar.getBoundingClientRect();
    const pct  = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const dur  = YTPlayer.getDur();
    if (dur > 0) YTPlayer.seek(pct * dur);
  }

  function setVolume(val) {
    volume = +val;
    YTPlayer.setVol(volume);
    DB.setSetting('volume', volume).catch(() => {});
  }

  // ── Progress Timer ────────────────────────────────────────────────────
  function startProgressTimer() {
    stopProgressTimer();
    progressTimer = setInterval(updateProgress, 500);
  }

  function stopProgressTimer() {
    if (progressTimer) { clearInterval(progressTimer); progressTimer = null; }
  }

  function updateProgress() {
    const cur = YTPlayer.getTime();
    const dur = YTPlayer.getDur();
    if (isNaN(cur) || isNaN(dur) || dur === 0) return;

    const pct = (cur / dur) * 100;
    const bar = document.getElementById('progress-bar');
    if (bar) bar.style.width = `${pct}%`;

    document.getElementById('player-time-current').textContent = formatTime(cur);
    document.getElementById('player-time-total').textContent   = formatTime(dur);
  }

  // ── UI Updates ────────────────────────────────────────────────────────
  function updateMiniPlayer(track) {
    const thumb  = document.getElementById('player-thumb');
    const title  = document.getElementById('player-title');
    const artist = document.getElementById('player-artist');

    if (thumb) {
      thumb.src = track.thumbnail || '';
      thumb.alt = track.title;
    }
    if (title)  title.textContent  = track.title  || 'Sin título';
    if (artist) artist.textContent = track.artist || 'Desconocido';

    // Update video modal texts too
    const vTitle  = document.getElementById('video-modal-title');
    const vArtist = document.getElementById('video-modal-artist');
    if (vTitle)  vTitle.textContent  = track.title  || '';
    if (vArtist) vArtist.textContent = track.artist || '';

    document.title = `${track.title} — vxnniSpot`;
  }

  function showMiniPlayer() {
    const player = document.getElementById('mini-player');
    if (player) {
      player.classList.remove('hidden');
      player.classList.add('flex');
    }
  }

  function updatePlayBtn(playing) {
    const playIcon  = document.getElementById('play-icon');
    const pauseIcon = document.getElementById('pause-icon');
    if (playIcon)  playIcon.classList.toggle('hidden',  playing);
    if (pauseIcon) pauseIcon.classList.toggle('hidden', !playing);
  }

  function showWaveBars(show) {
    const bars = document.getElementById('wave-bars');
    if (bars) bars.classList.toggle('hidden', !show);
  }

  async function updateLikeBtn(videoId) {
    const user = AppState.getUser();
    if (!user) return;
    const liked = await DB.isLiked(user.id, videoId).catch(() => false);
    const btn   = document.getElementById('like-btn');
    if (btn) btn.classList.toggle('like-active', liked);
  }

  // ── Video Modal ───────────────────────────────────────────────────────
  function toggleVideoPlayer() {
    if (!currentTrack) return;
    if (videoModalOpen) { closeVideoModal(); } else { openVideoModal(currentTrack); }
  }

  function openVideoModal(track) {
    const modal = document.getElementById('video-modal');
    if (!modal) return;

    if (!navigator.onLine) {
      // Offline: show thumbnail only
      document.getElementById('youtube-player-container').style.display = 'none';
      const fallback = document.getElementById('offline-video-fallback');
      const offThumb = document.getElementById('offline-thumb');
      if (fallback) fallback.classList.remove('hidden');
      if (offThumb)  offThumb.src = track.thumbnail || '';
    } else {
      document.getElementById('youtube-player-container').style.display = 'block';
      document.getElementById('offline-video-fallback').classList.add('hidden');
    }

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    videoModalOpen = true;
  }

  function closeVideoModal() {
    const modal = document.getElementById('video-modal');
    if (modal) modal.classList.add('hidden');
    document.body.style.overflow = '';
    videoModalOpen = false;
  }

  // ── Session Persistence ───────────────────────────────────────────────
  function saveSession(track) {
    DB.setSetting('lastTrack', JSON.stringify(track)).catch(() => {});
  }

  async function restoreSession() {
    try {
      const last = await DB.getSetting('lastTrack');
      if (!last) return;
      const track = JSON.parse(last);
      if (track?.videoId) {
        currentTrack = track;
        updateMiniPlayer(track);
        showMiniPlayer();
      }
    } catch { /* silently fail */ }
  }

  // ── Liked Song Toggle ─────────────────────────────────────────────────
  async function toggleLikeCurrent() {
    const user = AppState.getUser();
    if (!user) { UI.toast('Inicia sesión para guardar canciones', 'info'); return; }
    if (!currentTrack) return;

    try {
      const liked = await DB.isLiked(user.id, currentTrack.videoId);
      if (liked) {
        await DB.unlikeTrack(user.id, currentTrack.videoId);
        UI.toast('Eliminado de Me gusta', 'info');
      } else {
        await DB.likeTrack(user.id, currentTrack);
        UI.toast('Añadido a Me gusta ♥', 'success');
      }
      updateLikeBtn(currentTrack.videoId);
      // Refresh liked page if open
      if (AppState.currentPage === 'liked') Pages.liked();
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────
  function formatTime(secs) {
    if (isNaN(secs)) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60).toString().padStart(2,'0');
    return `${m}:${s}`;
  }

  function setQueue(tracks, startIndex = 0) {
    queue      = tracks || [];
    queueIndex = startIndex;
  }

  function getCurrent()  { return currentTrack; }
  function getQueue()    { return queue; }
  function getIsPlaying(){ return isPlaying; }

  return {
    init, playTrack, togglePlay, nextTrack, prevTrack,
    toggleShuffle, seekTo, setVolume, toggleLikeCurrent,
    toggleVideoPlayer, openVideoModal, closeVideoModal,
    setQueue, getCurrent, getQueue, getIsPlaying, formatTime,
  };
})();

// Expose to global for HTML onclick handlers
function togglePlay()        { Player.togglePlay(); }
function nextTrack()         { Player.nextTrack(); }
function prevTrack()         { Player.prevTrack(); }
function toggleShuffle()     { Player.toggleShuffle(); }
function seekTo(e)           { Player.seekTo(e); }
function setVolume(v)        { Player.setVolume(v); }
function toggleLikeCurrent() { Player.toggleLikeCurrent(); }
function toggleVideoPlayer() { Player.toggleVideoPlayer(); }
function closeVideoModal()   { Player.closeVideoModal(); }
