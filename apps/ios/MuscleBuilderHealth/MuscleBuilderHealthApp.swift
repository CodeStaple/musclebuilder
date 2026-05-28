import SwiftUI

@main
struct MuscleBuilderHealthApp: App {
    @StateObject private var sync = HealthKitSync()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(sync)
        }
    }
}
