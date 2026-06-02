# MuscleBuilder — native iOS app

A full SwiftUI client (not just the old HealthKit companion): JWT auth, a Today
dashboard (readiness, streak, PRs, suggested workout), an SSE AI coach, in-app
HealthKit sync, APNs push, a rest-timer Live Activity, and a home-screen widget.

The earlier `MuscleBuilderHealth` companion (HealthKit → `/health/live/batch`
via a pairing code) is superseded by this app, which authorizes uploads with the
signed-in user's JWT — no pairing code needed.

## Layout

```
apps/ios/
├── project.yml                 # XcodeGen spec (generates the .xcodeproj)
├── MuscleBuilder/
│   ├── App/                    # @main app, Info.plist, entitlements, PrivacyInfo
│   ├── Core/                   # Auth (Keychain), MBClient, models, HealthSync, Push, Live Activity
│   └── Views/                  # Login, Today, Coach, Health, Root (tabs)
└── MuscleBuilderWidget/        # WidgetKit streak/readiness widget
```

## Generate the project & build

The `.xcodeproj` is generated from `project.yml` so we never hand-edit a fragile
pbxproj:

```bash
brew install xcodegen
cd apps/ios && xcodegen generate
open MuscleBuilder.xcodeproj
```

Set `API_BASE_URL` (scheme env var) to your API, e.g. `http://localhost:8000`
for the simulator or your LAN/prod URL for a device.

## Apple Developer prerequisites (cannot be scripted)

These require a paid Apple Developer account and must be done by a human in the
Apple Developer portal / Xcode:

1. **Enroll** in the Apple Developer Program ($99/yr).
2. **Signing**: set `DEVELOPMENT_TEAM` in `project.yml` (or pick your team in
   Xcode → Signing & Capabilities). Bundle id `app.musclebuilder.MuscleBuilder`.
3. **Capabilities** (already in the entitlements file): HealthKit, Push
   Notifications, and an **App Group** `group.app.musclebuilder` (shared with the
   widget for the snapshot). Add the App Group in the portal + Xcode.
4. **APNs auth key**: create an **APNs Auth Key (.p8)** in the portal. Give the
   backend `APNS_KEY_P8` (file contents), `APNS_KEY_ID`, `APNS_TEAM_ID`,
   `APNS_BUNDLE_ID` (see `apps/api/.../config.py` + Helm secrets).
5. **App Store review**: HealthKit apps require the usage strings in `Info.plist`
   (present) and the `PrivacyInfo.xcprivacy` manifest (present, declares
   Health & Fitness data, no tracking).

## OpenAPI client decision

The plan called for a spike on `swift-openapi-generator`. We ship a small
hand-authored typed client (`Core/MBClient.swift` + `Core/Models.swift`) instead:
the app touches only a handful of endpoints, the generator adds an SPM build
dependency and codegen step, and the FastAPI 3.1 spec needs `operationId`s to
generate clean Swift. If the surface grows, adopt `swift-openapi-generator`:
`make openapi` already exports `packages/shared/openapi.json` to feed it.

## Backend integration

- Auth: `POST /auth/login|signup|refresh` (Keychain-stored access + refresh).
- Dashboard: `GET /readiness`, `/me/streak`, `/analytics/prs`, `/schedule/suggest-day`.
- Coach: `POST /chat/stream` (SSE via `URLSession.bytes`).
- Health: `POST /health/live/batch` (JWT).
- Push: `POST /me/devices` with `{platform:"ios", apns_token}` (shared
  notifications service; the same service powers web-push).

## Verify (smoke test — requires Xcode + a device)

> Not runnable in CI / headless: needs macOS + Xcode + a physical iPhone for
> HealthKit & APNs, plus the Apple Developer setup above.

1. `xcodegen generate && open MuscleBuilder.xcodeproj`, set team + `API_BASE_URL`.
2. Run on a device. Sign up / sign in → tokens land in Keychain.
3. Today tab shows live readiness, streak, recent PRs, and today's suggestion.
4. Coach tab streams a response token-by-token.
5. Health tab → "Sync now" uploads HealthKit samples (verify rows via the API).
6. Accept the push prompt; confirm a row in `notification_devices` (platform=ios),
   then `POST /me/devices/test` delivers a notification.
7. Add the widget to the home screen; confirm streak/readiness render.
