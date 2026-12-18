# SwasthSetu App — Local Offline SQLite Database (`DB_VERSION = 4`)

The Android ASHA mobile application runs offline-first on SQLite without ever connecting directly to remote PostgreSQL credentials.

## Runtime Location (Android Studio Source Tree)
For standard Android Gradle compilation, the live Kotlin SQLite classes live inside the Android module under:
- `app/frontend/app/src/main/kotlin/com/swasthsetu/asha/data/local/SwasthSetuDbHelper.kt`
- `app/frontend/app/src/main/kotlin/com/swasthsetu/asha/data/local/LocalDatabaseRepository.kt`
- `app/frontend/app/src/main/kotlin/com/swasthsetu/asha/data/local/SeedDataFactory.kt`
- `app/frontend/app/src/main/kotlin/com/swasthsetu/asha/data/local/PatientPhotoStorage.kt`

## Schema Reference
See [sqlite-schema.sql](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/local-database/sqlite-schema.sql) for the canonical table definitions mirrored from `SwasthSetuDbHelper.kt` (`users`, `auth_state`, `families`, `patients`, `health_visits`, `sync_queue`, `advisories`, `follow_ups`).
