# SwasthSetu Android App (`testing_app`)

Standalone native **Kotlin + Jetpack Compose (Material 3) + SQLite** Android mobile frontend for **ASHA / ANM** community health workers.

## Included in This Repository
- `app-debug.apk` — Prebuilt debug APK (~21 MB) ready to install directly on Android devices or emulators without rebuilding.
- `app/src/main/` — All 18 Compose screens, animated `SwasthyaSetu` textured emblem splash & brand identity (`SwasthyaSetuBranding.kt`), optional patient verification photo capture, Material 3 healthcare green theme tokens, Navigation 3 routes, SQLite offline database (`SwasthSetuDbHelper`), on-device `RiskEngine`, persistent salted PBKDF2 4-digit PIN lock (`PinSecurityManager`), bilingual EN / हिंदी strings, and `SyncEngine`.
- `app/src/main/assets/risk-rules.json` — Bundled versioned risk rules consumed directly on-device offline.
- `app/src/test/` — Unit tests (`SwasthSetuCoreTest.kt`, `SwasthyaSetuBrandingTest.kt`) covering critical/moderate/normal risk evaluation, PIN hashing/5-attempt lockout, sync batch planning, and splash animation choreography.
- `gradle/` & `gradlew` / `gradlew.bat` — Gradle `9.1.0` wrapper + version catalog (`gradle/libs.versions.toml` with AGP `9.0.1`, Kotlin `2.3.20`, compileSdk `36`, minSdk `26`).
- `shared/` — `risk-rules.json`, `API_CONTRACT.md`, and `types.ts` for backend sync alignment.
- `docs/` — Design system tokens (`swasthsetu_design_system.md`), `rules.md`, `design.md`, and `SWASTHSETU_MASTER_CONTEXT.md`.

## Install Prebuilt APK Directly
Transfer [`app-debug.apk`](./app-debug.apk) to an Android device (API 26+) or run:
```powershell
adb install -r app-debug.apk
```

## Setup & Build from Source

### Prerequisites
- Android Studio (with Android SDK API 36 installed) or JDK 17 / JDK 21 + Android SDK command-line tools.

### 1. Configure Local SDK Path
Open `testing_app/` directly in Android Studio (which auto-creates `local.properties`), or copy `local.properties.example` to `local.properties` and set your Android SDK path (`sdk.dir=...`).

### 2. Run Unit Tests & Build Debug APK
On Windows PowerShell:
```powershell
.\gradlew.bat testDebugUnitTest --no-daemon
.\gradlew.bat assembleDebug --no-daemon
```

On macOS / Linux:
```bash
./gradlew testDebugUnitTest --no-daemon
./gradlew assembleDebug --no-daemon
```

Output debug APK:
`app/build/outputs/apk/debug/app-debug.apk`

Install onto an Android device or emulator:
```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
```
