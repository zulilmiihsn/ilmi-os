# iLmi — Web OS & Interactive Portfolio

An interactive macOS and iOS simulator built with Next.js 15, React 18, TypeScript 5, Zustand 5,
and Tailwind CSS v4, serving as an interactive personal portfolio.

[Live Demo](https://zulilmiihsn.github.io/iLmi) · [Features](#features) · [Architecture](#architecture) · [Getting Started](#getting-started) · [Contributor Guide](AGENTS.md)

---

## Features

### macOS Desktop Shell (`>= 1024px`)

- **Window Manager**: GPU-composited open/minimize/restore animations, drag/resize, Sequoia green-button window tiling, Exposé (`F3`), App Switcher (`Alt+Tab`), and Spotlight (`Cmd/Ctrl+K` or `Cmd/Ctrl+Space`).
- **Desktop Workspace**: Persistent desktop icons, context menus, Menu Bar with Control Center & Notification Center, magnifying Liquid Glass Dock, Launchpad (`Applications`), Boot Screen, and Passcode Lock Screen.

### iOS Mobile Shell (`< 1024px`)

- **Home Screen**: Free-placement draggable icon grid (`@dnd-kit`), multi-page parallax swipe, Batteries widget, Dynamic Island, Control Center, Notification Center, and Lock Screen.
- **Adaptive Apps**: Container-query (`@xl:`/`@2xl:`) responsive layouts switching cleanly between macOS multi-pane windows and iOS floating Liquid Glass sheets and toolbars.

### Built-In Applications (24 Apps)

| Category                   | Applications                                                                                                                                                            |
| :------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **System & Files**         | Finder, Files (shared virtual filesystem), Terminal, Settings (Display, Wallpaper, Passcode, Backup/Reset), Activity Monitor                                            |
| **Communication**          | Messages (with optional iLmi Cloud DMs & Lounge), Mail, Phone, Contacts                                                                                                 |
| **Productivity**           | Notes (with optional real-time shared notes), Calendar, Reminders, TextEdit, Calculator, Clock, Voice Memos                                                             |
| **Media & Web**            | Photos (editor & Share Studio), Camera (live stream + filters + photo strip), Music (curated One Direction library + Apple Music Search & persistent Favorites), Safari |
| **Navigation & Utilities** | Maps (MapLibre GL 3D vector Apple Maps style + Satellite), Weather (Open-Meteo + offline fallback), Compass (dial + spirit level), Flappy iLmi                          |

---

## Tech Stack

- **Framework**: Next.js 15.5 (App Router) & React 18.3
- **Language**: TypeScript 5.9 (`strict`, `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`)
- **Styling**: Tailwind CSS v4 (CSS-first `@theme` tokens + Liquid Glass layers)
- **State**: Zustand 5
- **Icons & Maps**: `lucide-react`, `maplibre-gl`, `@dnd-kit/*`
- **Optional Cloud Relay**: `@supabase/supabase-js` (runs 100% offline-first when env vars are unset)
- **Testing**: Vitest 5 (unit) & Playwright (desktop + mobile browser E2E)

---

## Architecture

```text
app/               # Next.js App Router root layout, globals, device shell switch
components/
  Desktop/         # macOS shell (Desktop, MenuBar, Dock, Window, Spotlight, Launchpad)
  Mobile/          # iOS shell (HomeScreen, StatusBar, DynamicIsland, ControlCenter, NotificationCenter)
  Apps/            # 24 lazily loaded applications (dynamic registry in utils/appComponents.tsx)
stores/            # Zustand stores (apps, windows, settings, controlCenter, notifications, nowPlaying, cloud)
utils/             # Shared virtual filesystem, storage adapters, hooks, shortcuts, optional iLmi Cloud client
styles/            # Tailwind v4 base, utilities, iOS/macOS tokens, motion keyframes
types/             # Shared TypeScript interfaces
constants/         # Shared OS layout & timing constants
browser-tests/     # Playwright E2E and visual regression suites
```

See [AGENTS.md](AGENTS.md) for engineering standards, data-integrity invariants, and testing guidelines.

---

## Getting Started

### Prerequisites

- **Node.js 22**
- **pnpm 11**

### Local Development

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

### Verification Gates

```bash
pnpm exec tsc --noEmit --incremental false
pnpm lint
pnpm format:check
pnpm test
pnpm build
```

Browser E2E tests (Playwright):

```bash
pnpm exec playwright test
```

---

## License

MIT — see [LICENSE](LICENSE).
