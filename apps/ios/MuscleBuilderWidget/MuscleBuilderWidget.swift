import SwiftUI
import WidgetKit

/// Home-screen widget showing the current streak + readiness. Reads the latest
/// snapshot the app writes into the shared App Group container after a refresh.
struct MBSnapshot: Codable {
    var streak: Int
    var readiness: Int?
    var updatedAt: Date
}

private let appGroup = "group.app.musclebuilder"

enum SnapshotStore {
    static func read() -> MBSnapshot? {
        guard let d = UserDefaults(suiteName: appGroup)?.data(forKey: "snapshot") else { return nil }
        return try? JSONDecoder().decode(MBSnapshot.self, from: d)
    }
}

struct MBEntry: TimelineEntry {
    let date: Date
    let snapshot: MBSnapshot?
}

struct MBProvider: TimelineProvider {
    func placeholder(in context: Context) -> MBEntry { MBEntry(date: .now, snapshot: MBSnapshot(streak: 5, readiness: 82, updatedAt: .now)) }
    func getSnapshot(in context: Context, completion: @escaping (MBEntry) -> Void) {
        completion(MBEntry(date: .now, snapshot: SnapshotStore.read()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<MBEntry>) -> Void) {
        let entry = MBEntry(date: .now, snapshot: SnapshotStore.read())
        completion(Timeline(entries: [entry], policy: .after(.now.addingTimeInterval(3600))))
    }
}

struct MuscleBuilderWidgetView: View {
    var entry: MBEntry
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Label("\(entry.snapshot?.streak ?? 0)d", systemImage: "flame.fill")
                .font(.title2.bold())
                .foregroundStyle(.orange)
            if let r = entry.snapshot?.readiness {
                Text("Readiness \(r)").font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
            Text("MuscleBuilder").font(.caption2).foregroundStyle(.tertiary)
        }
        .padding()
        .containerBackground(.fill.tertiary, for: .widget)
    }
}

@main
struct MuscleBuilderWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MuscleBuilderWidget", provider: MBProvider()) { entry in
            MuscleBuilderWidgetView(entry: entry)
        }
        .configurationDisplayName("Streak & Readiness")
        .description("Your training streak and today's readiness.")
        .supportedFamilies([.systemSmall])
    }
}
