import SwiftUI

struct HealthView: View {
    @EnvironmentObject var sync: HealthSync
    @State private var status = ""

    var body: some View {
        NavigationStack {
            List {
                Section("Apple Health") {
                    Text("Your workouts, HRV, sleep, and resting HR feed your readiness score and recovery heatmap.")
                        .font(.footnote).foregroundStyle(.secondary)
                    Button("Sync now") {
                        Task {
                            do { try await sync.syncNow(); status = "Synced ✓" }
                            catch { status = "Sync failed" }
                        }
                    }
                    if let last = sync.lastSync {
                        Text("Last sync: \(last.formatted(date: .abbreviated, time: .shortened))")
                            .font(.caption).foregroundStyle(.secondary)
                    }
                    if !status.isEmpty { Text(status).font(.caption) }
                }
                Section {
                    Button("Sign out", role: .destructive) { Auth.shared.clear() }
                }
            }
            .navigationTitle("Health")
            .task { try? await sync.requestAuthorizationIfNeeded() }
        }
    }
}
