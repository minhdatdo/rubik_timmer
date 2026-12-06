# Achievements, Ao5 Contest Mode & Firebase Google Login

## Goal Description

Add a cloud-backed Achievements system and WCA-style Ao5 Contest Mode to **Bộ Đếm Rubik Stackmat**, powered by Firebase Authentication (Google Sign-In) and Cloud Firestore:

1. **Same-rank sibling pages** alongside `/timer`:
   - `/achievements` — **Thành tích**: displays the user's all-time fastest solve (with its scramble & 2D cube preview), WCA Average of 5 (Ao5) of the 5 newest solves, best Ao5 contest record, and a rolling list of the **20 newest solves**.
   - `/ao5` — **Thi đấu Ao5**: a dedicated 5-solve WCA contest mode using the Stackmat timer where the user completes 5 consecutive scrambles in a row and receives an official WCA Ao5 breakdown.
2. **Firebase Google Sign-In & Cloud-Only Persistence**:
   - Users sign in with Google (`GoogleAuthProvider`) to save and view their achievements in Cloud Firestore (`users/{uid}/achievements/summary`).
   - Guests (not signed in) see a **pre-start notice popup** when clicking **Bắt đầu** (or **Thi đấu Ao5**) on the landing page, letting them sign in with Google first or continue without saving.

---

## User Review Required

> [!IMPORTANT]
> **Firebase Console Setup Required Before Testing Live Login/Sync**
> To enable live Google Sign-In and Firestore persistence, you will need to:
> 1. Enable **Authentication → Sign-in method → Google** in the Firebase Console for your project.
> 2. Create a **Cloud Firestore** database in the Firebase Console and deploy the included `firestore.rules`.
> 3. Copy the Firebase Web App config keys (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, etc.) into your local `.env` file (template in `.env.example`).
>
> The app handles missing env vars gracefully with a clear UI notice instead of crashing.

> [!NOTE]
> **Ao5 Calculation Rule**
> Both the "Average of 5 newest solves" on `/achievements` and the `/ao5` Contest Mode use standard **WCA Ao5 (trimmed mean)**: drop the single fastest and single slowest of the 5 solves, and average the middle 3 (formatted with `formatTimerMs`). Dropped times are displayed in parentheses, e.g. `(9.812)`.

---

## Architecture Overview

```mermaid
flowchart TD
    Landing["/ LandingScreen<br/>(Google Auth Chip + Guest Notice Modal)"]
    Timer["/timer TimerScreen<br/>(Free Stackmat Timer, Landscape)"]
    Ao5["/ao5 Ao5ContestScreen<br/>(5-Solve WCA Contest, Landscape)"]
    Ach["/achievements AchievementsScreen<br/>(PB + Scramble, Recent Ao5, Last 20 Solves)"]

    Landing -->|Guest: Popup -> Sign In or Continue| Timer
    Landing -->|Guest: Popup -> Sign In or Continue| Ao5
    Landing --> Ach
    Timer <--> Ach
    Ao5 <--> Ach

    subgraph Firebase["Firebase"]
        Auth["Firebase Auth<br/>(GoogleAuthProvider)"]
        FS["Cloud Firestore<br/>users/{uid}/achievements/summary"]
    end

    Auth --> FS
    Timer -.->|if signed in: save solve| FS
    Ao5 -.->|if signed in: save solves & contest| FS
    FS -->|realtime snapshot| Ach
```

---

## Proposed Changes

### 1. Achievements Domain Engine & Unit Tests

- `src/engine/achievements.ts`: pure TypeScript domain types (`StoredSolve`, `Ao5Calculation`, `Ao5ContestResult`, `UserAchievements`), WCA Ao5 calculator (`calculateWcaAo5`, `calculateRecentAo5`), and immutable state updaters (`recordSolveInAchievements`, `recordAo5ContestInAchievements`) capping `recentSolves` at 20 while preserving all-time `fastestSolve`.
- `src/engine/achievements.test.ts`: unit tests covering WCA Ao5 edge cases, tie-breaking, 20-solve rolling cap, PB preservation, and Ao5 contest recording.

### 2. Firebase SDK, Auth & Firestore Persistence

- `package.json`: add `firebase`.
- `.env.example`: document `VITE_FIREBASE_*` environment variables (never commit secrets outside `.env`).
- `firestore.rules` & `firebase.json`: owner-only Firestore rules (`request.auth.uid == userId`, `recentSolves.size() <= 20`).
- `src/services/firebase.ts`: lazy Firebase initialization from `import.meta.env.VITE_FIREBASE_*`.
- `src/services/achievementsStore.ts`: Firestore `onSnapshot` subscription and `runTransaction` updates at `users/{uid}/achievements/summary`.

### 3. React Hooks & Timer Integration

- `src/hooks/useAuth.ts`: Google sign-in (`signInWithPopup` with `signInWithRedirect` fallback), sign-out, and auth state tracking.
- `src/hooks/useAchievements.ts`: cloud-only achievements hook keyed by `user?.uid ?? null`.
- `src/hooks/useStackmatTimer.ts`: optional `onSolveComplete` callback fired on `RUNNING -> STOPPED`.

### 4. Routing & New Screens

- `src/App.tsx`: History API routing across `/`, `/timer`, `/ao5`, and `/achievements`.
- `src/components/GuestNoticeModal.tsx`: pre-start popup for unauthenticated users clicking **Bắt đầu** or **Thi đấu Ao5**.
- `src/components/LandingScreen.tsx`: Google Auth bar + three sibling actions (**Bắt đầu**, **Thi đấu Ao5**, **Thành tích**).
- `src/components/TimerScreen.tsx`: **Thành tích** header shortcut and saved-state indicator.
- `src/components/Ao5ContestScreen.tsx`: 5-solve WCA contest mode using the Stackmat timer + summary breakdown.
- `src/components/AchievementsScreen.tsx`: fastest solve with scramble & 2D preview, Ao5 of 5 newest solves, best Ao5 contest, and 20 newest solves list.
- `src/index.css`: `.stackmat-scrollable` for smooth mobile vertical scrolling on `/achievements`.

---

## Verification Plan

### Automated Tests
1. `npm test`
2. `npm run build`

### Manual Verification
1. Guest flow on `/`: click **Bắt đầu** / **Thi đấu Ao5** while signed out → verify `GuestNoticeModal` appears and guest mode works without Firestore writes.
2. Firebase Google Login & Cloud Sync (with `.env` configured and Auth/Firestore enabled): sign in, complete 5+ solves on `/timer` and a 5-solve session on `/ao5`, verify `/achievements` updates and persists across reloads, and verify sign-out clears cloud state.
3. Navigation & mobile layout: test browser Back/Forward across `/`, `/timer`, `/ao5`, and `/achievements`, and verify `/achievements` scrolls cleanly.
