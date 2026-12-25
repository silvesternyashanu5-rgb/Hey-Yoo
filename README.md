# Hey Yoo

Offline-ready messaging, voice/video calls, saved chat rooms, QR/email invites, local storage profiles, and JAIS multilingual AI — built as an installable Progressive Web App (PWA).

## Offline & App Installation

Hey Yoo is configured with `vite-plugin-pwa`, a complete Web App Manifest (`standalone` display mode, icons, maskable icon, shortcuts, narrow/wide screenshots), and Workbox offline caching (`navigateFallback: '/index.html'`).

- **Android / Desktop (Chrome, Edge):** Open the live app URL and tap **Install Hey Yoo** (or use the browser address bar install icon). Once installed, Hey Yoo opens in its own app window and loads offline.
- **iPhone / iPad (Safari):** Tap **Share** → **Add to Home Screen**.
- **PWABuilder:** Publish the app over HTTPS, then enter the live published URL at [pwabuilder.com](https://www.pwabuilder.com) to generate Android / desktop app packages.

## Features

- **Saved Chat Rooms:** Open Chat creates a persistent Room Account with a strict 1 active room limit until ended (read-only archive) or linked with Google.
- **Local Storage Profiles:** Save, switch, and remove multiple offline profiles with device-stored compressed avatars.
- **Email & QR Invites:** Instant invite recording, clipboard copy, native Share Sheet, email handoff, and offline QR code generation/scanning.
- **Full Screen Mode:** Built-in full screen toggle available on the welcome screen, chats header, desktop sidebar, and profile view.
- **JAIS Multilingual AI & 20 Language Lessons:** Cached offline lessons plus server-proxied AI chat/voice when online.

## Local Development

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env` if you want optional server-side features (`GEMINI_API_KEY` for JAIS AI, optional `GMAIL_APP_PASSWORD` for direct SMTP email invites). Never commit `.env` or passwords to GitHub.

## Production Build

```bash
npm run build
npm run start
```
