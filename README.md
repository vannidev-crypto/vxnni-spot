# vxnniSpot 🎵

Tu universo musical sin límites — plataforma de música y video estilo Spotify con toque cyberpunk oscuro.

---

## 🚀 Setup rápido

### 1. Clona y configura credenciales

```bash
git clone https://github.com/tu-usuario/vxnnispot.git
cd vxnnispot

# Copia la plantilla de config (NUNCA edites config.example.js directamente)
cp js/config.example.js js/config.js
```

Abre `js/config.js` y pon tu API key real:

```js
const APP_CONFIG = {
  YOUTUBE_API_KEY: 'AIzaSy...tu-key-real-aqui...',
  DEFAULT_REGION: 'MX',
  SEARCH_MAX_RESULTS: 20,
};
```

### 2. Obtener la API Key de YouTube Data API v3

1. Ve a [Google Cloud Console](https://console.cloud.google.com/)
2. Crea un proyecto → **APIs & Services** → Habilita **YouTube Data API v3**
3. Crea credenciales → **API Key**
4. En producción: restricción de dominio en la consola de Google
5. Cuota gratuita: **10,000 unidades/día** (suficiente para uso personal)

### 3. Servir localmente

```bash
# Python (sin dependencias)
python3 -m http.server 8080

# Node.js
npx serve .

# VS Code → extensión Live Server
```

Abre: `http://localhost:8080`

> ⚠️ **No abrir `index.html` directamente** — los Service Workers y módulos JS requieren HTTP.

---

## 🧱 Stack técnico

| Capa | Tecnología |
|------|-----------|
| UI Framework | HTML5 + Tailwind CSS CDN |
| Estilos custom | CSS3 Variables + animaciones |
| 3D / Partículas | Three.js r128 |
| Base de datos | IndexedDB (SQLite equivalente para PWA) |
| Audio & Video | YouTube IFrame API oficial (sin yt-dlp) |
| Datos | YouTube Data API v3 |
| Offline | Service Worker + Cache API (3 estrategias) |
| Auth crypto | Web Crypto API (PBKDF2 + salt) |
| PWA | Web App Manifest + íconos |

---

## 📁 Estructura

```
vxnnispot/
├── .gitignore            # ← js/config.js está aquí (nunca se sube)
├── index.html            # Shell PWA + todos los modales
├── manifest.json         # PWA: íconos, nombre, colores
├── sw.js                 # Service Worker (cache offline)
├── README.md
├── css/
│   └── main.css          # Estilos completos (cyberpunk / neon)
├── icons/
│   ├── icon-192.png      # PWA icon
│   └── icon-512.png      # PWA icon splash
└── js/
    ├── config.example.js # ✅ Plantilla pública (SÍ en Git)
    ├── config.js         # ❌ Credenciales reales (NO en Git)
    ├── db.js             # IndexedDB: usuarios, playlists, likes, historial
    ├── youtube.js        # YouTube Data API v3 + IFrame Player Manager
    ├── player.js         # Reproductor, cola, shuffle, mini-player
    ├── ui.js             # Componentes: cards, toasts, menú contextual
    └── app.js            # Auth, páginas, routing, Three.js, PWA init
```

---

## ✨ Funcionalidades

- 🔐 **Auth local** — registro/login con PBKDF2 + salt (Web Crypto API), sin servidores externos
- 🎵 **Búsqueda en tiempo real** — YouTube Data API v3 con debounce y caché en memoria
- 🎬 **Video integrado** — YouTube IFrame API oficial (100% legal, sin yt-dlp)
- 📡 **Offline inteligente** — detecta conectividad: online muestra video, offline muestra portada
- ❤️ **Me gusta** — canciones favoritas por usuario, persistidas en IndexedDB
- 📋 **Playlists** — crea, gestiona y elimina playlists con portada automática
- 🕐 **Historial** — últimas 100 reproducciones, limpieza automática
- 🌐 **PWA instalable** — Service Worker + Manifest + iconos
- 🎨 **Three.js** — partículas 3D en el fondo de la app y anillos en el login
- ⌨️ **Atajos de teclado** — `Space` play/pause, `Cmd+→` siguiente, `Cmd+←` anterior

---

## 🔒 Seguridad

- Contraseñas hasheadas con **PBKDF2 + salt aleatorio** (Web Crypto API, 100,000 iteraciones)
- Cero datos enviados a servidores externos — todo en **IndexedDB local**
- API Key de YouTube: **restringe al dominio** en Google Cloud Console para producción
- `js/config.js` en `.gitignore` — credenciales nunca en repositorio

---

## ⚠️ Límites conocidos

- YouTube Data API v3: **10,000 unidades/día** gratis (búsqueda = ~100 unidades/req)
- Reproducción de audio offline: solo metadatos y portada (sin descarga de audio)
- Requires HTTP server — no funciona como `file://`
