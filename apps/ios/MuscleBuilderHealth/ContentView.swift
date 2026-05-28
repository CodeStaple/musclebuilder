import SwiftUI

struct ContentView: View {
    @EnvironmentObject var sync: HealthKitSync
    @State private var code = ""
    @State private var status = "Enter pairing code from web Health page"

    var body: some View {
        NavigationStack {
            Form {
                Section("Pair device") {
                    TextField("Pairing code", text: $code)
                        .textInputAutocapitalization(.characters)
                    Button("Pair & sync") {
                        Task {
                            status = await sync.pairAndSync(code: code)
                        }
                    }
                }
                Section("Status") {
                    Text(status)
                    if let last = sync.lastSync {
                        Text("Last sync: \(last.formatted())")
                    }
                }
            }
            .navigationTitle("MuscleBuilder Health")
        }
    }
}
