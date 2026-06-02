import SwiftUI

@MainActor
final class TodayViewModel: ObservableObject {
    @Published var readiness: Readiness?
    @Published var streak: Streak?
    @Published var prs: [PR] = []
    @Published var suggestion: DaySuggestion?
    @Published var loading = false

    func load() async {
        loading = true
        defer { loading = false }
        async let r = try? await MBClient.shared.get("readiness", as: Readiness.self)
        async let s = try? await MBClient.shared.get("me/streak", as: Streak.self)
        async let p = try? await MBClient.shared.get("analytics/prs", as: [PR].self)
        async let d = try? await MBClient.shared.get("schedule/suggest-day", as: DaySuggestion.self)
        readiness = await r
        streak = await s
        prs = await p ?? []
        suggestion = await d
    }
}

struct TodayView: View {
    @StateObject private var vm = TodayViewModel()

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    if let s = vm.suggestion {
                        Card(title: "Today · \(s.split.capitalized)") {
                            Text(s.rationale).font(.subheadline).foregroundStyle(.secondary)
                            Text("\(s.exercises.count) exercises ready").font(.caption).foregroundStyle(.tertiary)
                        }
                    }
                    HStack(spacing: 12) {
                        Card(title: "Readiness") {
                            Text(vm.readiness?.score.map(String.init) ?? "—").font(.system(size: 40, weight: .bold))
                            Text(vm.readiness?.band.capitalized ?? "").font(.caption).foregroundStyle(.secondary)
                        }
                        Card(title: "Streak") {
                            Text("\(vm.streak?.current ?? 0)").font(.system(size: 40, weight: .bold))
                            Text("\(vm.streak?.longest ?? 0) best").font(.caption).foregroundStyle(.secondary)
                        }
                    }
                    Card(title: "Recent PRs") {
                        if vm.prs.isEmpty {
                            Text("Log sets to start setting records.").font(.caption).foregroundStyle(.secondary)
                        } else {
                            ForEach(vm.prs.prefix(5)) { pr in
                                HStack {
                                    Text(pr.name).font(.subheadline)
                                    Spacer()
                                    Text("\(Int(pr.weightKg))kg × \(pr.reps)").font(.caption.monospaced()).foregroundStyle(.orange)
                                }
                            }
                        }
                    }
                }
                .padding()
            }
            .navigationTitle("Today")
            .refreshable { await vm.load() }
            .task { await vm.load() }
        }
    }
}

/// Small reusable card container.
struct Card<Content: View>: View {
    let title: String
    @ViewBuilder var content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title.uppercased()).font(.caption2).foregroundStyle(.secondary)
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
        .background(.quaternary.opacity(0.4), in: RoundedRectangle(cornerRadius: 16))
    }
}
