import Foundation

// Typed slices of the API responses the app consumes. Field names use
// camelCase; the decoder converts from the API's snake_case.

struct Readiness: Decodable {
    let score: Int?
    let band: String
    let advice: String
}

struct Streak: Decodable {
    let current: Int
    let longest: Int
    let lastWorkout: String?
}

struct PR: Decodable, Identifiable {
    var id: String { exerciseId + achievedAt }
    let exerciseId: String
    let name: String
    let weightKg: Double
    let reps: Int
    let e1rm: Double
    let achievedAt: String
}

struct SuggestionExercise: Decodable, Identifiable {
    var id: String { exerciseId }
    let exerciseId: String
    let name: String
    let sets: Int
    let reps: Int
    let weightKg: Double
    let rpe: Double
}

struct DaySuggestion: Decodable {
    let date: String
    let split: String
    let rationale: String
    let exercises: [SuggestionExercise]
}
