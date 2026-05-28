# MuscleBuilder Health (iOS companion)

Native SwiftUI app for live HealthKit sync to `POST /health/live/batch`.

## Setup

1. Open `MuscleBuilderHealth.xcodeproj` in Xcode 15+.
2. Set your Team & bundle id; enable HealthKit capability.
3. Configure `API_BASE_URL` in `ApiClient.swift` (default `http://localhost:8000`).
4. Run on device (HealthKit requires a physical iPhone).

## Pairing

1. In the web app, open **Health** → **Generate pairing code**.
2. Enter the 6-character code in the iOS app.
3. Background sync runs via `BGAppRefreshTask` and foreground refresh.

## Metrics synced

steps, heart_rate, hrv, sleep_hours, vo2max, body_mass, resting_hr, active_energy
