import Foundation
import HealthKit

@MainActor
final class HealthKitSync: ObservableObject {
    private let store = HKHealthStore()
    @Published var lastSync: Date?

    private let readTypes: Set<HKObjectType> = {
        var types = Set<HKObjectType>()
        if let t = HKQuantityType.quantityType(forIdentifier: .stepCount) { types.insert(t) }
        if let t = HKQuantityType.quantityType(forIdentifier: .heartRate) { types.insert(t) }
        if let t = HKQuantityType.quantityType(forIdentifier: .heartRateVariabilitySDNN) { types.insert(t) }
        if let t = HKQuantityType.quantityType(forIdentifier: .vo2Max) { types.insert(t) }
        if let t = HKQuantityType.quantityType(forIdentifier: .bodyMass) { types.insert(t) }
        if let t = HKQuantityType.quantityType(forIdentifier: .restingHeartRate) { types.insert(t) }
        if let t = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned) { types.insert(t) }
        if let t = HKCategoryType.categoryType(forIdentifier: .sleepAnalysis) { types.insert(t) }
        return types
    }()

    func pairAndSync(code: String) async -> String {
        do {
            try await store.requestAuthorization(toShare: [], read: readTypes)
            _ = try await ApiClient.pair(code: code)
            try await syncNow()
            return "Paired and synced OK"
        } catch {
            return "Error: \(error.localizedDescription)"
        }
    }

    func syncNow() async throws {
        let anchor = UserDefaults.standard.string(forKey: "health_anchor")
        var samples: [[String: Any]] = []
        let since = Calendar.current.date(byAdding: .day, value: -7, to: Date()) ?? Date()

        if let steps = HKQuantityType.quantityType(forIdentifier: .stepCount) {
            samples.append(contentsOf: try await queryQuantity(steps, type: "steps", unit: .count(), since: since))
        }
        if let hr = HKQuantityType.quantityType(forIdentifier: .restingHeartRate) {
            samples.append(contentsOf: try await queryQuantity(hr, type: "resting_hr", unit: HKUnit.count().unitDivided(by: .minute()), since: since))
        }
        if let mass = HKQuantityType.quantityType(forIdentifier: .bodyMass) {
            samples.append(contentsOf: try await queryQuantity(mass, type: "body_mass", unit: .gramUnit(with: .kilo), since: since))
        }

        let next = try await ApiClient.uploadBatch(samples: samples, anchor: anchor)
        UserDefaults.standard.set(next, forKey: "health_anchor")
        lastSync = Date()
    }

    private func queryQuantity(_ type: HKQuantityType, type label: String, unit: HKUnit, since: Date) async throws -> [[String: Any]] {
        try await withCheckedThrowingContinuation { cont in
            let pred = HKQuery.predicateForSamples(withStart: since, end: Date())
            let q = HKSampleQuery(sampleType: type, predicate: pred, limit: 50, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)]) { _, results, err in
                if let err { cont.resume(throwing: err); return }
                let out = (results as? [HKQuantitySample])?.map { s -> [String: Any] in
                    [
                        "sample_type": label,
                        "value": s.quantity.doubleValue(for: unit),
                        "unit": unit.unitString,
                        "recorded_at": ISO8601DateFormatter().string(from: s.endDate),
                    ]
                } ?? []
                cont.resume(returning: out)
            }
            store.execute(q)
        }
    }
}
