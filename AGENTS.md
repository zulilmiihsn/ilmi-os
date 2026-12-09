# AGENTS.md — Contributor Guide for Humans & AI Coding Agents

iLmi is a macOS/iOS simulator (Next.js 15 App Router, React 18, Zustand 5, Tailwind CSS v4, MapLibre GL)
that doubles as an interactive portfolio. Historical 2026-09 audit records live in
`CODE_QUALITY_PLAN.md` and `CODE_QUALITY_AUDIT.md` (read before large refactors).

## Architecture & Module Map (Single-Read Orientation)

```text
app/page.tsx               -> Device shell switch (<1024px iOS HomeScreen, >=1024px macOS Desktop)
components/Desktop/        -> macOS shell (Desktop, MenuBar, Dock, Window, Spotlight, Launchpad, ControlCenter)
components/Mobile/         -> iOS shell (HomeScreen, StatusBar, DynamicIsland, NotificationCenter, ControlCenter)
components/Shell/          -> Cross-platform shell primitives shared by Desktop & Mobile (e.g. LockScreenClock)
components/Apps/<App>/     -> 24 apps (canonical layout: components/Apps/<AppName>/<AppName>.tsx; Notes/Photos/Files allow feature subdirs; no unused barrels)
stores/                    -> Zustand 5 stores: apps, windows, settings, controlCenter, notifications, nowPlaying, cloud (split under stores/cloud/)
utils/appComponents.tsx    -> Dynamic next/dynamic app registry (name guard in utils/componentNames.ts)
utils/canvasUtils.ts       -> Shared pure Canvas helpers (cover-crop math, text sanitize, thermal barcode)
utils/scrollCollapse.ts    -> Shared scroll-collapse helper for floating mobile tab bars (Files, Music, Photos)
utils/fileSystem/          -> Shared virtual filesystem (Finder, Files, Terminal, TextEdit) + ilmi:filesystem-changed
utils/ilmiCloud/           -> Optional Supabase cloud relay (offline-first when NEXT_PUBLIC_SUPABASE_* unset)
utils/osBackup.ts          -> Canonical backup/restore/factory-reset allowlist for all persisted localStorage keys
styles/                    -> Tailwind v4 CSS-first tokens (app/globals.css @theme) + Liquid Glass (@layer components in utilities.css) + base/ios/macos/animations
browser-tests/             -> Playwright E2E specs (Desktop 1440x900 & Mobile 390x844)
```

## 0. Toolchain & Gates

- Runtime: Node 22, pnpm 11 locally and in CI (`pnpm-lock.yaml` v9, enforced via `.npmrc` + `engines`).
- Gates, in this order (never run `build` concurrently with `tsc` — it resets `.next/` mid-check):
  `pnpm exec tsc --noEmit --incremental false` -> `pnpm lint` (zero warnings)
  -> `pnpm format:check` -> `pnpm test` -> `pnpm build`
- Browser tests: `PLAYWRIGHT_EDGE_EXE` points at the on-disk Edge build locally, then
  `pnpm exec playwright test`. Never run Playwright (`next dev --port 3100`) while `next start` is running.
- Coverage (`@vitest/coverage-v8`) is report-only. No global % gate, ever.
  Behavior assertions beat line-chasing; leave unreachable defensive guards alone.

## 1. How to Change Code Here

- Smallest diff that fixes the behavior. One task, one focused change; no drive-by refactors.
- Never change runtime behavior "while you're at it". If a behavior must change,
  say so explicitly and cover it with a test first (red -> green).
- Formatting: keep Prettier (`pnpm format:check`) green; separate bulk formatting from behavior commits.
- Use `@/*` imports for cross-layer references (`@/stores/...`, `@/utils/...`, `@/types`, `@/constants`)
  and relative `./` imports inside the same feature directory.
- Stage only intended files after verifying `git diff --numstat`. Never commit, stash, or push without explicit permission.
- Commit style: `feat|fix|docs|test|chore|perf(scope): concise imperative summary`.

## 2. Data Integrity (Non-Negotiable)

- Distinguish **absent** (seed defaults), **valid-empty** (`[]` is legal, never reseed),
  **invalid** (render defaults, set write-lock, leave stored payload untouched), and
  **unavailable/throwing** (report failure, never claim success).
- `save*` must return an observable boolean; callers surface failure in UI
  (dialog stays open, banner, draft preserved) — never silent-save.
- Legacy migration: write to the new key, **re-read to verify**, only then remove the old key.
  Standardize new storage keys on `ilmi:<domain>:v1` and register every persisted key in `utils/osBackup.ts`.
- Same-document views do NOT get native `storage` events. After a successful
  `saveFileSystem`, notify via `subscribeFileSystemChanged` (`ilmi:filesystem-changed`).

## 3. Type Safety & Security

- `strict`, `noUncheckedIndexedAccess`, `noUnusedLocals`, and `noUnusedParameters` are ON. Keep them green.
- Index access needs a guard or a justified fallback (`if (!touch) return`, `?.`/`??` with a one-line invariant comment).
- No `as unknown as` casts to paper over nullability; no `!` non-null assertions. Honest return types over convenient lies.
- Restrict persisted/user image data URLs to safe raster MIME types (`webp|jpeg|png|gif|avif` — never `image/svg+xml`),
  validate external URLs with `https?:` / `new URL()`, and never expose raw database errors or `.env.local` hints in UI.
- Prefer extracting pure, JSX-free helpers so domain logic is unit-testable without React.

## 4. Testing Rules

- Unit (vitest, node env): use `utils/testStorage.ts` (restores globals in `afterEach`). Test stores via `getState`/`setState`.
- Browser (Playwright + Edge/Chromium): scope locators per app (`.finder`, `.files-app`, `.clock-app`, `.terminal`);
  assert computed values (colors, fonts, geometry), not class names, except for utility presence (`pb-safe` rule scan).
  Prefer `expect.poll(...)` over blind `waitForTimeout(...)`.
- New UI behavior needs a browser test; new pure logic needs unit tests.
  Touch visual baselines only when design intentionally changed.

## 5. UI, Theme, Styling & Accessibility

- The app toggle owns dark mode via `.dark` — never follow OS `prefers-color-scheme`.
  Verify both directions (OS light + app dark, OS dark + app light).
- HIG dynamic dark tokens (`--color-ios-blue`, `--color-ios-orange` in `app/globals.css`) are intentionally
  redefined under `.dark`; OS preference must never override the app theme. Terminal must keep a real `font-mono` stack.
- Place utility classes (`.pb-safe`, `.ios-floating-dock-inset`) inside `@layer utilities` and Liquid Glass classes
  (`.ios-glass-*`, `.macos-glass-dock`) inside `@layer components` so responsive Tailwind overrides (`@xl:pb-4`, `@xl:bg-none`)
  work cleanly without `!important`. Never nest `backdrop-filter` elements inside `contain: layout` or parent `backdrop-filter`
  Backdrop Roots. Always put `-webkit-backdrop-filter` before `backdrop-filter`.
- Every modal dialog: `role="dialog"`, `aria-modal="true"`, `useFocusTrap`, `useRestoreFocus`, and Escape to close
  (portal sheets inside app root `portalTarget` when parent views apply `transform` push animations, e.g. Settings).
  Use real `<button type="button">`s with labels; keep `aria-hidden="true"` on decorative icons.

## 6. Explicitly DO NOT

- No framework rewrites, no Zustand replacement, no class hierarchies for SOLID's sake.
- No shared slider/theme/store wrappers, no arbitrary file-length limits, no hook-everything,
  no logger wrapper, no schema-migration-by-version-bump.
- Optional cloud relay (`stores/cloud.ts`, `utils/ilmiCloud/`) is strictly offline-first when Supabase env vars are unset;
  do not add mandatory login gates or server-side auth dependencies.
- No speculative perf work: measure on production builds first; never rely on Zustand 5 auto-shallow equality
  (Zustand 5 uses `Object.is` — always pass atomic selectors or `useShallow`).
- Do not "unify" palettes, cadences, or per-app rules that may be intentional. Difference is not duplication.

## 7. When Stuck

Prefer asking the owner over guessing on product decisions (seeds, eviction vs refuse-to-save, shell-switch state policy).
Real-device checks (camera/mic, physical touch, screen reader, background throttling) cannot be done headless —
write the browser test, note the device gap, and move on.
