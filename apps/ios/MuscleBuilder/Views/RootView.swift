import SwiftUI

struct RootView: View {
    @ObservedObject private var auth = Auth.shared
    @StateObject private var health = HealthSync()

    var body: some View {
        Group {
            if auth.isAuthed {
                TabView {
                    TodayView()
                        .tabItem { Label("Today", systemImage: "bolt.heart") }
                    CoachView()
                        .tabItem { Label("Coach", systemImage: "bubble.left.and.bubble.right") }
                    HealthView()
                        .environmentObject(health)
                        .tabItem { Label("Health", systemImage: "heart") }
                }
                .tint(.red)
            } else {
                LoginView()
            }
        }
    }
}
