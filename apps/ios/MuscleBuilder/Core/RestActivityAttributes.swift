import Foundation

#if canImport(ActivityKit)
import ActivityKit

/// Live Activity / Dynamic Island state for the rest timer between sets.
struct RestActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var endsAt: Date
        var exerciseName: String
        var setNumber: Int
    }

    var startedAt: Date
}
#endif
