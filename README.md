# Azkar

Daily Islamic remembrances that follow your real prayer times, with gentle reminders when they matter.

![Platform](https://img.shields.io/badge/platform-Android-3DDC84) ![Min Android](https://img.shields.io/badge/Android-7.0%2B-blue) ![License](https://img.shields.io/badge/license-MIT-green) ![Release](https://img.shields.io/badge/release-see%20Releases-informational)

## Overview

Morning, evening, after-prayer and before-sleep azkar are tied to the prayer times, which move every day. Most azkar apps are static books, or remind you at fixed clock times that drift away from the actual prayers.

Azkar calculates prayer times on your device from your location and shows the right azkar for the current part of the day, with a countdown to the next prayer. It schedules reminders relative to the prayers (for example, morning azkar shortly after Fajr) and can add a few short random dhikr reminders through the day.

## Key features

**Always the right azkar**
- A "Now" screen shows the azkar for the current period: upon waking, morning, after salah, evening, before sleep, or general thikr.
- Next-prayer countdown and today's prayer times at a glance.
- Browse every category in time-of-day order.

**Reminders that follow the prayers**
- Optional reminders for morning, evening, after-prayer and before-sleep azkar, each with an adjustable offset from the prayer time.
- Random dhikr reminders (SubhanAllah, Alhamdulillah, Allahu Akbar, La ilaha illa Allah) 3 to 5 times a day between 9am and 9pm, each with its own sound.
- Reminders are planned for the next 7 days and rebuilt automatically when you open the app, when settings change, and in the background.

**Accurate prayer times**
- Calculated offline on the device with the `adhan` library.
- Choose from 12 calculation methods (Muslim World League, ISNA, Umm al-Qura, Egyptian, Karachi, Dubai, Kuwait, Qatar, Singapore, Turkey, Tehran, Moonsighting Committee) and the Shafi'i or Hanafi Asr.
- High-latitude handling for places where Fajr or Isha do not occur normally.

**Practical to use**
- Tap counters for azkar that are repeated, with haptic feedback and daily progress.
- Arabic text with transliteration and a Qur'an or hadith reference for each entry (79 azkar).
- Light and dark themes.
- Automatic updates: the app checks GitHub Releases at most once a day (can be turned off in Settings > Updates), tells you when a newer version exists, and downloads and installs it on request. Android itself refuses an update that is signed with a different key than the installed app, and the app only offers `.apk` assets from the configured repository over HTTPS.

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/now.png" alt="What to read now, and the next prayer" width="200"><br><sub>What to read now, and the next prayer</sub></td>
    <td align="center"><img src="docs/screenshots/directory.png" alt="Every collection, Arabic and English" width="200"><br><sub>Every collection, Arabic and English</sub></td>
    <td align="center"><img src="docs/screenshots/updates.png" alt="Settings, with built-in updates" width="200"><br><sub>Settings, with built-in updates</sub></td>
    <td align="center"><img src="docs/screenshots/welcome.png" alt="Location stays on your device" width="200"><br><sub>Location stays on your device</sub></td>
  </tr>
</table>

Prayer times shown for central Cairo.

## Download and install

1. Open the [latest release](../../releases/latest) and download the `.apk` file.
2. On your Android phone, allow installing apps from your browser or file manager when prompted.
3. Open the downloaded file and tap Install.

Requires Android 7.0 or newer.

## Getting started

1. Open the app and allow notifications when asked.
2. Open Settings and tap the location button to use your GPS location, or search for your city by name (on Android the search also needs location permission; approximate is enough).
3. Pick the calculation method used in your region and your Asr (madhab) setting.
4. Turn on the reminders you want and adjust their offsets. On Android 12 and newer, allow exact alarms so reminders arrive on time.
5. Use "Send test notification" to confirm reminders work on your device.

## Privacy and permissions

Azkar has no account, no analytics and no backend. Settings, location and counter progress are stored only on your device. Prayer times are calculated locally. Update checks contact `api.github.com` (and download from `github.com` when you choose to update); no personal data is sent. This can be turned off in Settings > Updates. Apart from that, the only network use is converting a city name to coordinates (and coordinates to a place name) through the location service of your device's operating system.

| Permission | Why it is needed |
|---|---|
| Location (while in use) | Calculate prayer times for where you are. You can also search for a city by name; Android requires the permission for that too. |
| Notifications | Show azkar and dhikr reminders. |
| Exact alarms (`SCHEDULE_EXACT_ALARM`) | Deliver reminders at the scheduled minute rather than late. |
| Run at startup / wake lock | Used by the background task so the reminder schedule is restored after a reboot. |
| Install packages (`REQUEST_INSTALL_PACKAGES`) | Let you install a downloaded update. Android asks you to confirm each install and to allow installs from Azkar the first time. |
| Vibration | Notification and counter haptics. |

## Works great with

Azkar is a standalone app and does not integrate with other apps.

## Roadmap

- English translations of the azkar
- Home screen widget with the next prayer and current azkar
- Qibla direction
- Optional adhan sounds
- Additional languages for the interface
- Backup and restore of settings

## Build from source

Prerequisites: Node.js 20 or newer, npm, JDK 17 and the Android SDK.

```bash
npm ci
npm test              # unit tests
npm run typecheck     # TypeScript check
npm run lint          # ESLint
npm start             # development server
```

Release APK (the `android/` folder is generated by Expo and is not committed):

```bash
npm run build:android
```

The APK is written to `android/app/build/outputs/apk/release/app-release.apk`. It bundles the JavaScript, so it runs without a development server.

Release signing reads these environment variables (or Gradle properties of the same name):

```
RELEASE_STORE_FILE
RELEASE_STORE_PASSWORD
RELEASE_KEY_ALIAS
RELEASE_KEY_PASSWORD
```

If any of them is missing, the build falls back to the debug key so anyone can still build it.

The update repository is set in `app.json` under `expo.extra.updateRepo` so forks can point it at their own releases.

## Tech stack

TypeScript, React Native with Expo (SDK 58), Expo Router, expo-notifications, expo-location, expo-background-task, expo-file-system, adhan, AsyncStorage, Jest.

## Support

Found a problem or have an idea? Open a GitHub issue.

## License

Released under the [MIT License](LICENSE).
