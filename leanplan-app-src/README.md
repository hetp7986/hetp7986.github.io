# LeanPlan — Lean Model Canvas Business Planner

A React Native (Expo) app to prepare a business plan easily using the
Lean Model Canvas (Ash Maurya's one-page adaptation of the Business Model Canvas).

Design: premium dark navy + gold, like BizGuides (approved preview v2, 2026-12-25).

## Features (v1)
- **Home** — continue your plan, start blank, or start from a template
  (Local service / Online store / App-SaaS / Restaurant). Multiple plans.
- **Canvas** — all 9 blocks on one screen, tap any block to edit.
  Order: Customer Segments → Problem → Unique Value Proposition → Solution →
  Channels → Revenue Streams → Cost Structure → Key Metrics → Unfair Advantage.
- **Guide** — one question at a time with formula, example and coach tip.
  Mark each answer **Fact** or **Guess**. Auto-saves on the phone.
- **Plan** — health %, one-page summary, pick your riskiest guess,
  write the next test, export a one-page **PDF**, share/copy the summary,
  duplicate the plan as a new version.
- Works **offline**, no login, no server. Plans are stored on the device
  (AsyncStorage). Comes with BizGuides + Wedding Video example plans.

## Run it on your phone (Expo Go)
1. Install **Expo Go** from the Play Store / App Store.
2. On a computer: `npm install` then `npm start`
3. Scan the QR code with Expo Go.

## Build an Android APK (EAS, free Expo account)
```
npm install -g eas-cli
eas login
eas build -p android --profile preview
```
EAS builds in the cloud and gives a download link for the APK —
no Android Studio needed. The `preview` profile in `eas.json`
is already set to produce an installable APK.

## Project
- `App.js` — the whole app (screens, canvas data, templates, PDF export)
- `app.json` — name "LeanPlan", dark navy splash/icon, package `com.bizguides.leanplan`
- Expo SDK 58 · React Native 0.88 · AsyncStorage · expo-print · expo-sharing · expo-clipboard

## GitHub options (no Expo account, no computer)
- **Try in browser:** https://hetp7986.github.io/leanplan/ (web build on GitHub Pages)
- **APK via GitHub Actions:** `.github/workflows/build-apk.yml` builds a free
  installable APK in the cloud. Push this project to a GitHub repo, open the
  Actions tab, run "Build LeanPlan APK", download the `leanplan-apk` artifact.
