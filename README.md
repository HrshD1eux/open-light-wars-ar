<div align="center">

# OpenLightWars AR

**Open-source AR Laser Tag Party Game for Web PWA & Native Android**

> *"Your phone is the blaster. Your room is the arena."*

[![Live Demo](https://img.shields.io/badge/Play%20Live-Cloudflare%20Workers-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://play.openlightwars.workers.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-0EA5E9?style=for-the-badge)](./LICENSE)
[![Web: Three.js + React](https://img.shields.io/badge/Web-Three.js%20%7C%20React%20%7C%20TS-38BDF8?style=for-the-badge&logo=threedotjs&logoColor=white)](./web)
[![Android: Kotlin + Compose](https://img.shields.io/badge/Android-Kotlin%20%7C%20Compose-10B981?style=for-the-badge&logo=android&logoColor=white)](./android)
[![Server: Durable Objects + Rust](https://img.shields.io/badge/Server-Durable%20Objects%20%7C%20Rust-F59E0B?style=for-the-badge&logo=rust&logoColor=white)](./cloudflare)

[**Play Now (`play.openlightwars.workers.dev`)**](https://play.openlightwars.workers.dev) · [Features](#features) · [Screenshots](#screenshots) · [Cloudflare Setup (Important for Forks)](#self-hosting--cloudflare-configuration) · [Local Dev](#local-development) · [Android Build](#native-android-build)

</div>

---

## Overview

**OpenLightWars AR** transforms any room, backyard, or park into an instant augmented-reality laser tag arena—no vests, IR hardware, or paid accounts required. Built cross-platform for mobile browsers (**Three.js + WebGL + DeviceOrientation + WebRTC Camera**) and **native Android (Kotlin + Jetpack Compose + CameraX + ML Kit Pose + IMU Sensors)**, synced in real time via **Cloudflare Workers + Durable Objects** (with an optional local **Rust `axum` + `tokio`** server).

---

## Screenshots

| Play & Squad Lobby | 3D PBR Gunsmith (23 Guns, 9 Slots) |
| :---: | :---: |
| ![Play & Squad Lobby](./docs/screenshots/play-lobby.png) | ![3D PBR Gunsmith](./docs/screenshots/gunsmith-3d.png) |

| 3D Supply Chests & Armory Drops | Custom Draggable AR HUD Layout |
| :---: | :---: |
| ![3D Supply Chests](./docs/screenshots/supply-chest-3d.png) | ![Custom AR HUD Layout](./docs/screenshots/custom-hud-editor.png) |

<div align="center">

| Live Solo AR Arena (3D Blaster, Drone Waves & Compass Radar) |
| :---: |
| ![Live Solo AR Arena](./docs/screenshots/ar-solo-arena.png) |

</div>

---

## Features

- **23 Firearms & 21 Compressed PBR 3D Models (`.glb`):** Pistols, SMGs, Assault Rifles, DMRs, Bolt Sniper, Shotguns, Mammoth LMG, and Havoc Launcher—optimized with `Meshopt` + `WebP` (`~5.1 MB` total across all 21 weapon models) for instant mobile loading.
- **Per-Weapon Fire Modes:**
  - `AUTO`: Hold trigger for continuous fire at weapon RPM (`Kestrel`, `Vector`, `Vanguard M4`, `Tempest AK`, `Mammoth LMG`, etc.)
  - `BURST`: Timed 3-round burst per trigger press (`Triad`, `Aurora`)
  - `SEMI` / `BOLT` / `PUMP` / `LAUNCHER`: Precision single-tap firing
- **Realistic Audio & Animations:**
  - 16 recorded CC0 ballistic firearm `.ogg` audio samples (`Deases/GunLib`) with eager preloading & Web Audio synthesis fallback
  - Detachable 3D magazine eject, fresh mag insert, and bolt-rack kick animations during reload
  - Real-time Three.js 3D Supply Chest opening with sliding latches, spring-hinged lid, volumetric light beam, and spark burst
- **9-Slot Gunsmith & Progression:** Optics, muzzles (including suppressors that switch firing audio), barrels, underbarrels, magazines, stocks, grips, IR lasers, and perks—with **Coins earned exclusively by playing** and free 3D inspection of locked weapons.
- **Multiplayer Squads & Unique Callsigns:**
  - 4-letter squad codes (`FFA` up to 4 / `Teams 3v3` up to 6), `Even Footing` mode, real-time server damage/health HUD, **Tag Cards**, **Victory Podium**, and tactical gadgets (`Flashbang`, `Pulse Grenade`, `Smoke Screen`, `Cooldown Device`)
  - Auto-generated unique callsigns per device (`Viper-482`, `Lynx-112`, etc.) plus server-enforced unique player names per room
- **Custom AR HUD Layout Editor:** Rearrange and resize `FIRE`, `RELOAD`, `AIM`, `TECH`, and `Health & Ammo` from Settings or directly inside a live match.
- **AR Safety Guards & Gyro Aiming:** Screen-orientation-aware W3C/Android coordinate quaternion aiming (portrait & auto-landscape), **Speed Lock** (`> 1.65 m/s`), **Low-Light Luma Guard**, and privacy-preserving on-device ML Kit / canvas hit verification (no camera video ever leaves your device).

---

## Repository Structure

```text
AR/
├── shared/
│   └── game_spec.json    # Canonical spec: 23 guns, 9 gunsmith slots, 6 skins, 4 drop tiers, 5 drones, 11 bosses
├── cloudflare/           # Free-tier Cloudflare Workers + Durable Objects WebSocket & SQLite Leaderboard server
├── web/                  # React + TypeScript + Three.js + WebGL AR PWA client
├── android/              # Native Android Kotlin app (Jetpack Compose, CameraX, ML Kit Pose, IMU, SoundPool)
├── server/               # Self-hosted Rust (axum + tokio) WebSocket & leaderboard server alternative
├── docs/screenshots/     # Live web app UI & AR screenshots
└── LICENSE               # MIT License
```

---

## Self-Hosting & Cloudflare Configuration

> **Important for anyone deploying or forking this repository:** Update the Cloudflare Worker name, subdomain, and client server URLs below to point to **your own** Cloudflare account instead of the upstream `play.openlightwars.workers.dev` deployment.

### 1. Update Cloudflare Worker Details (`cloudflare/wrangler.toml`)

Edit [`cloudflare/wrangler.toml`](./cloudflare/wrangler.toml):

```toml
name = "my-openlightwars" # <-- Change to your own Worker name
main = "src/index.ts"
compatibility_date = "2025-04-01"

[assets]
directory = "../web/dist"
binding = "ASSETS"

[durable_objects]
bindings = [
  { name = "SQUAD_HUB", class_name = "SquadHubDO" },
  { name = "LEADERBOARD", class_name = "LeaderboardDO" }
]

[[migrations]]
tag = "v1"
new_sqlite_classes = ["SquadHubDO", "LeaderboardDO"]
```

- When prompted by `npx wrangler deploy`, register your own `workers.dev` subdomain (e.g. `https://<name>.<your-subdomain>.workers.dev`), or attach a custom domain in the **Cloudflare Dashboard → Workers & Pages → Settings → Domains & Routes**.
- Never commit `.wrangler/` local state or Cloudflare API tokens (`cloudflare/.gitignore` excludes them).
- Free tier supports Workers + SQLite-backed Durable Objects **without a credit card**.

### 2. Deploy the Web Client + Worker

```bash
cd web
npm install
npm run build

cd ../cloudflare
npm install
npx wrangler login
npx wrangler deploy
```

### 3. Update Default Server URLs in Clients

| Target | Where to update | Notes |
| --- | --- | --- |
| **Web PWA (Same-Origin)** | No change needed | Defaults to `window.location.origin` automatically when served from your Worker ([`web/src/services/profile.ts`](./web/src/services/profile.ts)). |
| **Web PWA (Separate Static Host)** | `web/.env` → `VITE_SERVER_URL=https://<your-worker>.workers.dev` | Set only if hosting `web/dist` outside Cloudflare Workers Assets. |
| **Android APK Default URL** | [`android/.../ProfileStore.kt`](./android/app/src/main/java/com/openlightwars/ar/model/ProfileStore.kt) | Change `val serverUrl: String = "https://play.openlightwars.workers.dev"` to your deployed Worker URL before building. |
| **In-App Override (No Rebuild)** | **Settings → Multiplayer Server URL** | Any player on Web or Android can paste a custom `https://` or `http://` server URL directly in Settings. |

---

## Local Development

### Rust Server + Web PWA (Mobile LAN over HTTPS)

Mobile browsers require **HTTPS** for Camera (`getUserMedia`) and Gyroscope (`DeviceOrientationEvent`) access:

1. **Start the Rust multiplayer & leaderboard server** (`http://127.0.0.1:8080`):
   ```bash
   cd server
   cargo test
   cargo run --release
   ```
2. **Start the Vite HTTPS dev server** (proxies `/api` and `/ws` to `:8080`):
   ```bash
   cd web
   npm install
   npm run dev
   ```
3. Open **`https://localhost:5178`** on desktop or **`https://<your-pc-lan-ip>:5178`** on your phone (accept the self-signed dev certificate warning). On Windows, allow inbound port `5178` if blocked by Firewall:
   ```powershell
   New-NetFirewallRule -DisplayName "OpenLightWars Web Dev" -Direction Inbound -Protocol TCP -LocalPort 5178 -Action Allow
   ```

### Native Android Build

```bash
cd android
.\gradlew.bat testDebugUnitTest assembleDebug
# Output APK: android/app/build/outputs/apk/debug/app-debug.apk
```

---

## Credits & Asset Attributions

- 3D weapon models & CC0 firearm sound recordings are documented in [`web/public/ASSETS_ATTRIBUTION.md`](./web/public/ASSETS_ATTRIBUTION.md).

## License

Licensed under the [MIT License](./LICENSE).
