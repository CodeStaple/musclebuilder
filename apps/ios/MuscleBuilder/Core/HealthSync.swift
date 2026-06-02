import Foundation
import HealthKit

/// HealthKit reader that uploads samples via the authed JWT client
/// (POST /health/live/batch). Unlike the old companion app there is no pairing
/// code — the signed-in user's token authorizes the upload directly.
@MainActor
final class HealthSync: ObservableObject {
    private let store = HKHealthStore()
    @Published var lastSync: Date?

    private let readTypes: Set<HKObjectType> = {
        var types = Set<HKObjectType>()
        for id in [HKQuantityTypeIdentifier.stepCount, .heartRate, .heartRateVariabilitySDNN, .vo2Max, .bodyMass, .restingHeartRate, .activeEnergyBurned] {
            if let t = HKQuantityType.quantityType(forIdentifier: id) { types.insert(t) }
        }
        if let t = HKCategoryType.categoryType(forIdentifier: .sleepAnalysis) { types.insert(t) }
        return types
    }()

    func requestAuthorizationIfNeeded() async throws {
        guard HKHealthStore.isHealthDataAvailable() else { return }
        try await store.requestAuthorization(toShare: [], read: readTypes)
    }

    struct Sample: Encodable { let sampleType: String; let value: Double; let unit: String; let recordedAt: String }
    struct Batch: Encodable { let anchor: String?; let samples: [Sample] }

    func syncNow() async throws {
        try await requestAuthorizationIfNeeded()
        let since = Calendar.current.date(byAdding: .day, value: -7, to: Date()) ?? Date()
        var samples: [Sample] = []
        if let t = HKQuantityType.quantityType(forIdentifier: .stepCount) {
            samples += try await query(t, label: "steps", unit: .count(), since: since)
        }
        if let t = HKQuantityType.quantityType(forIdentifier: .restingHeartRate) {
            samples += try await query(t, label: "resting_hr", unit: HKUnit.count().unitDivided(by: .minute()), since: since)
        }
        if let t = HKQuantityType.quantityType(forIdentifier: .heartRateVariabilitySDNN) {
            samples += try await query(t, label: "hrv", unit: .secondUnit(with: .milli), since: since)
        }
        if let t = HKQuantityType.quantityType(forIdentifier: .bodyMass) {
            samples += try await query(t, label: "body_mass", unit: .gramUnit(with: .kilo), since: since)
        }
        _ = try await MBClient.shared.postRaw("health/live/batch", body: Batch(anchor: nil, samples: samples))
        lastSync = Date()
    }

    private func query(_ type: HKQuantityType, label: String, unit: HKUnit, since: Date) async throws -> [Sample] {
        try await withCheckedThrowingContinuation { cont in
            let pred = HKQuery.predicateForSamples(withStart: since, end: Date())
            let sort = [NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)]
            let q = HKSampleQuery(sampleType: type, predicate: pred, limit: 100, sortDescriptors: sort) { _, results, err in
                if let err { cont.resume(throwing: err); return }
                let iso = ISO8601DateFormatter()
                let out = (results as? [HKQuantitySample])?.map {
                    Sample(sampleType: label, value: $0.quantity.doubleValue(for: unit), unit: unit.unitString, recordedAt: iso.string(from: $0.endDate))
                } ?? []
                cont.resume(returning: out)
            }
            store.execute(q)
        }
    }
}
