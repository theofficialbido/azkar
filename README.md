# Azkar

A mobile app for daily azkar (Islamic remembrances). It shows the right adhkar for the time of day, based on your local prayer times, and sends reminders for them.

## The problem

Muslims have set adhkar for the morning, the evening, after each prayer and before sleep, but those moments move every day with the prayer times, so they are easy to miss. Most azkar apps are static books, or remind you at fixed clock times that drift away from the actual prayers. This app calculates the prayer times on the device from your location and schedules reminders relative to them: morning azkar after Fajr, evening azkar after Asr, and so on. It also sends 3 to 5 short reminders at random times during the day (SubhanAllah, Alhamdulillah, Allahu Akbar, La ilaha illa Allah), each with its own sound, so dhikr stays on your mind between the fixed times.

## What's inside

```
app/                    Screens (Expo Router: every file is a route)
  _layout.tsx           Root stack, fonts, notification handler, tap-to-open, rescheduling on launch/foreground
  (tabs)/index.tsx      "Now" screen: current period's azkar, next prayer countdown, onboarding
  (tabs)/directory.tsx  All categories in time-of-day order
  (tabs)/settings.tsx   Location, calculation method, madhab, reminder toggles and offsets, permissions
  category/[id].tsx     One category's azkar with tap counters
src/
  data/                 azkar.json (79 adhkar with sources), categories, the random dhikr phrases
  lib/
    prayerTimes.ts      Prayer time calculation (adhan), including high-latitude handling
    period.ts           Which period ("morning", "after salah", ...) it is right now
    scheduler.ts        Builds and schedules the local notifications (pure, unit-tested builder)
    settings.ts         Persisted settings with validation and a shared hook
    background.ts       Background task that tops up the schedule
    location.ts         GPS location and manual city lookup
  components/           Cards, prayer times row, countdown, counters, theme
assets/sounds/          Notification sounds for the random dhikr reminders
```

Reminders are planned for the next 7 days, capped at 60 because iOS allows at most 64 pending local notifications. The schedule is rebuilt on every launch, when the app comes to the foreground, when settings change, and from a background task. The random reminders are seeded from the date, so a day's times stay the same across reschedules.

## Built with

- **TypeScript**: the whole app
- **React Native + Expo (SDK 58)**: cross-platform app and native modules
- **Expo Router**: file-based navigation
- **expo-notifications**: local reminders, custom sounds, Android channels, exact alarm permission
- **expo-location**: device location and city geocoding
- **expo-background-task / expo-task-manager**: periodic background rescheduling
- **adhan**: prayer time calculation
- **AsyncStorage**: settings and daily counter progress
- **expo-haptics**, **Amiri font** (`@expo-google-fonts/amiri`): counter feedback and Arabic text
- **Jest (jest-expo)**: unit tests for the scheduling and prayer-time logic

## What I learned

- **Prayer-time maths.** Calculating prayer times with `adhan`: calculation methods, Shafi'i vs Hanafi Asr, and high-latitude rules. Edge cases matter: when Isha falls late, the before-sleep reminder lands after midnight, and a reschedule just after midnight was silently dropping it until the schedule started from "yesterday".
- **Local notifications.** Scheduling with `expo-notifications` under the iOS 64-pending limit, cancelling and rescheduling on launch, foreground and in the background, using stable identifiers so overlapping reschedules don't create duplicates, and requesting exact alarms on Android 12+ so reminders aren't delivered late.
- **Custom sounds and channels.** Custom notification sounds are bundled through the config plugin. On Android the sound belongs to the notification channel and can't change after the channel is created, so each sound gets its own channel. Custom sounds need a development build; they don't play in Expo Go.
- **Seeded randomness and testing.** Using a date-seeded PRNG so "random" reminders stay stable across reschedules, and keeping the schedule builder pure so the logic can be tested with Jest without native modules.

## Installation and running

### 1. Prerequisites

- [Node.js](https://nodejs.org/) 20 or newer (tested with Node 24) and npm
- Git
- A phone with [Expo Go](https://expo.dev/go) for quick testing, or Android Studio / Xcode (macOS only) for a development build
- Optional, for cloud builds: an [Expo account](https://expo.dev/signup)

### 2. Clone the repo

```bash
git clone https://github.com/theofficialbido/azkar.git
cd azkar
```

### 3. Install dependencies

```bash
npm ci
```

`npm ci` installs the exact versions pinned in `package-lock.json`. To add a package later, use `npx expo install <package>` so it picks a version compatible with the Expo SDK.

### 4. Configuration

None. The app has no API keys or `.env` file. Location, settings and progress stay on the device.

### 5. Run the app

Start the dev server:

```bash
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS). Expo Go is fine for the screens, prayer times and standard reminders, but **custom notification sounds and the exact alarm permission only work in a development build**:

```bash
# Local development build (needs Android Studio, or Xcode on macOS)
npx expo run:android
npx expo run:ios

# Or build in the cloud with EAS
npx eas-cli@latest build --profile development --platform android
```

The `ios/` and `android/` folders are generated by these commands (Continuous Native Generation) and aren't committed. Configure native behaviour in `app.json` instead.

The commands are the same on Windows, macOS and Linux. iOS builds need macOS, or EAS.

### 6. Run the tests

```bash
npm test             # Jest unit tests
npx tsc --noEmit     # type check
```

### Replacing the reminder sounds

The files in `assets/sounds/` are placeholder chimes. Replace them with real recordings that keep the same names (`subhanallah.wav`, `alhamdulillah.wav`, `allahuakbar.wav`, `lailahaillallah.wav`). Keep each file under 30 seconds, then rebuild the app.
