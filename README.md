# OpenLightWars AR

High-performance, open-source **AR Laser Tag** game inspired by **Light Wars AR** (`lightwarsar.com`) — built mobile-first for **Android (Kotlin + Jetpack Compose + CameraX + ML Kit Pose + IMU Sensors + SoundPool)** with an authoritative **Rust (`tokio` + `axum`) multiplayer & leaderboard server** and a **Three.js Web/PWA cross-play client**.

> *"Your phone is the gun. Your room is the map."*

## Repository Structure

```text
AR/
├── shared/
│   └── game_spec.json       # Canonical 23 guns, 9 gunsmith slots, 6 skins, 4 supply drop tiers, 5 drones, 11 bosses, safety constants
├── server/                  # Local/self-hosted Rust (axum + tokio) WebSocket squad & leaderboard server
├── cloudflare/              # Free-tier Cloudflare Workers + Durable Objects edge WebSocket & SQLite leaderboard server (no credit card)
├── android/                 # Native Android Kotlin app (Jetpack Compose, CameraX, ML Kit Pose, IMU Sensors, OkHttp)
├── web/                     # Three.js + React + WebGL + WebSocket cross-play AR PWA client (HTTPS enabled for mobile LAN)
└── LICENSE                  # MIT License
```

## Core Architecture & Features

- **23-Weapon Arsenal, 6 Skins & 9-Slot Gunsmith:** Pistols, SMGs, Rifles/DMRs/Snipers, Shotguns, and Heavy weapons (including `Mammoth LMG`, `Havoc Launcher`, and `Caracal AR`) with real-time stat computation, PBR sculpted 3D modular blasters (plus `.glb` override loader), and **Even Footing** mode toggle.
- **Squad Multiplayer (FFA up to 4 / Teams 3v3 up to 6):** 4-letter squad room codes (e.g. `K7QX`), authoritative `500 HP` combat, **Tag Cards**, **Victory Podium**, **Cooldown Device** / **Flashbang** / **Pulse Grenade**, and privacy-preserving on-device clothing color + pose distance hit matching.
- **Solo AR Drone & Boss Waves:** 5 drone archetypes + 11 bosses (`Warden` through `Overlord`) with boss-core power-ups.
- **Supply Drops & Progression:** Daily supply bonus + 4-tier Supply Drop crates unlocking skins, attachments, and Tag Cards.
- **Safety-First AR Guards:**
  - **Speed Lock** (IMU linear acceleration guard locks firing if player moves faster than `1.65 m/s`)
  - **Low-Light Luma Guard** (CameraX / Web real-time Y-plane luma check)
  - **On-Device Person Guard** (ML Kit Pose Detection on Android)
  - **Hide Flashes & Haptics** accessibility toggles

## Quick Start

### 1. Local Server + Mobile LAN Testing (`192.168.1.2:5173`)
1. Start the Rust server (`http://127.0.0.1:8080`):
   ```bash
   cd server
   cargo test
   cargo run --release
   ```
2. Start the Web PWA with HTTPS + `/api` & `/ws` proxy:
   ```bash
   cd web
   npm install
   npm run dev
   ```
3. On your phone (same Wi-Fi), open **`https://<your-pc-ip>:5178`** (e.g. `https://192.168.1.2:5178`) or on PC open **`https://localhost:5178`** and accept the local dev self-signed certificate prompt so Camera & Gyroscope work over HTTPS. If Windows Firewall blocks incoming LAN connections, allow port `5178` in an elevated PowerShell:
   ```powershell
   New-NetFirewallRule -DisplayName "OpenLightWars Web Dev" -Direction Inbound -Protocol TCP -LocalPort 5178 -Action Allow
   ```

### 2. Native Android App (`android/`)
```bash
cd android
.\gradlew.bat testDebugUnitTest assembleDebug
# Output APK: android/app/build/outputs/apk/debug/app-debug.apk
```

### 3. Free Cloud Hosting Without a Credit Card (Cloudflare Workers + Pages)
- **Server (`cloudflare/`):** Zero cold starts, native WebSockets + Durable Objects + persistent leaderboard on Cloudflare's free tier (no credit card required):
  ```bash
  cd cloudflare
  npm install
  npx wrangler login
  npx wrangler deploy
  ```
- **Web PWA (`web/`):** Build `npm run build` and deploy `web/dist` to **Cloudflare Pages** or **GitHub Pages** with `VITE_SERVER_URL=https://<your-worker>.workers.dev` (or paste it in the in-app **Settings** tab).

## License
MIT
