import Foundation

enum ApiClient {
    static var baseURL = URL(string: ProcessInfo.processInfo.environment["API_BASE_URL"] ?? "http://localhost:8000")!

    static func pair(code: String, deviceName: String = "iPhone") async throws -> String {
        var req = URLRequest(url: baseURL.appendingPathComponent("/health/auth/pair"))
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONEncoder().encode(["code": code.uppercased(), "device_name": deviceName])
        let (data, res) = try await URLSession.shared.data(for: req)
        guard let http = res as? HTTPURLResponse, http.statusCode == 200 else {
            throw URLError(.badServerResponse)
        }
        let json = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        guard let token = json?["device_token"] as? String else { throw URLError(.cannotParseResponse) }
        UserDefaults.standard.set(token, forKey: "device_token")
        return token
    }

    static func uploadBatch(samples: [[String: Any]], anchor: String?) async throws -> String {
        guard let token = UserDefaults.standard.string(forKey: "device_token") else {
            throw URLError(.userAuthenticationRequired)
        }
        var req = URLRequest(url: baseURL.appendingPathComponent("/health/live/batch"))
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        let body: [String: Any] = ["anchor": anchor as Any, "samples": samples]
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, res) = try await URLSession.shared.data(for: req)
        guard let http = res as? HTTPURLResponse, http.statusCode == 200 else {
            throw URLError(.badServerResponse)
        }
        let json = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        return (json?["next_anchor"] as? String) ?? ""
    }
}
