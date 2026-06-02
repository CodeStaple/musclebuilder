import SwiftUI

@MainActor
final class CoachViewModel: ObservableObject {
    @Published var transcript: String = ""
    @Published var streaming = false

    /// Stream the SSE coach response (POST /chat/stream) using URLSession bytes.
    func send(_ message: String) async {
        streaming = true
        transcript += "\n\nYou: \(message)\n\nCoach: "
        defer { streaming = false }

        let base = await MBClient.shared.baseURL
        var req = URLRequest(url: base.appendingPathComponent("chat/stream"))
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let token = await Auth.shared.accessToken {
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["message": message, "reasoning_effort": "low"])

        do {
            let (bytes, _) = try await URLSession.shared.bytes(for: req)
            for try await line in bytes.lines {
                guard line.hasPrefix("data: ") else { continue }
                let payload = String(line.dropFirst(6))
                if payload == "[DONE]" { break }
                guard let data = payload.data(using: .utf8),
                      let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { continue }
                if (obj["type"] as? String) == "content", let delta = obj["delta"] as? String {
                    transcript += delta
                }
            }
        } catch {
            transcript += "\n[connection error]"
        }
    }
}

struct CoachView: View {
    @StateObject private var vm = CoachViewModel()
    @State private var input = ""

    var body: some View {
        NavigationStack {
            VStack {
                ScrollView {
                    Text(vm.transcript.isEmpty ? "Ask your coach about training, recovery, or nutrition." : vm.transcript)
                        .font(.callout)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding()
                }
                HStack {
                    TextField("Message", text: $input)
                        .textFieldStyle(.roundedBorder)
                    Button("Send") {
                        let m = input; input = ""
                        Task { await vm.send(m) }
                    }
                    .disabled(vm.streaming || input.isEmpty)
                }
                .padding()
            }
            .navigationTitle("Coach")
        }
    }
}
