import Foundation

/// Auth-aware JSON API client mirroring apps/web/src/core/api-client.ts:
/// attaches the JWT access token, transparently refreshes on 401, and decodes
/// typed responses. We hand-author a small typed surface rather than depending
/// on swift-openapi-generator (see README "OpenAPI client decision").
actor MBClient {
    static let shared = MBClient()

    var baseURL = URL(string: ProcessInfo.processInfo.environment["API_BASE_URL"] ?? "http://localhost:8000")!

    struct APIError: Error { let status: Int; let body: String }

    func get<T: Decodable>(_ path: String, as type: T.Type) async throws -> T {
        try await request(path, method: "GET", body: nil, as: T.self)
    }

    func post<T: Decodable, B: Encodable>(_ path: String, body: B, as type: T.Type) async throws -> T {
        let data = try JSONEncoder().encode(body)
        return try await request(path, method: "POST", body: data, as: T.self)
    }

    @discardableResult
    func postRaw<B: Encodable>(_ path: String, body: B) async throws -> Data {
        let data = try JSONEncoder().encode(body)
        return try await requestData(path, method: "POST", body: data, retryOn401: true)
    }

    private func request<T: Decodable>(_ path: String, method: String, body: Data?, as type: T.Type) async throws -> T {
        let data = try await requestData(path, method: method, body: body, retryOn401: true)
        return try JSONDecoder.mb.decode(T.self, from: data)
    }

    private func requestData(_ path: String, method: String, body: Data?, retryOn401: Bool) async throws -> Data {
        var req = URLRequest(url: baseURL.appendingPathComponent(path))
        req.httpMethod = method
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let token = await Auth.shared.accessToken {
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        req.httpBody = body
        let (data, res) = try await URLSession.shared.data(for: req)
        guard let http = res as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        if http.statusCode == 401 && retryOn401, await refresh() {
            return try await requestData(path, method: method, body: body, retryOn401: false)
        }
        guard (200..<300).contains(http.statusCode) else {
            throw APIError(status: http.statusCode, body: String(data: data, encoding: .utf8) ?? "")
        }
        return data
    }

    /// Exchange the refresh token for a new access token.
    private func refresh() async -> Bool {
        guard let refresh = await Auth.shared.refreshToken else { return false }
        var req = URLRequest(url: baseURL.appendingPathComponent("auth/refresh"))
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONEncoder().encode(["refresh_token": refresh])
        guard let (data, res) = try? await URLSession.shared.data(for: req),
              let http = res as? HTTPURLResponse, http.statusCode == 200,
              let tok = try? JSONDecoder.mb.decode(TokenPair.self, from: data) else {
            await Auth.shared.clear()
            return false
        }
        await Auth.shared.setTokens(access: tok.accessToken, refresh: tok.refreshToken)
        return true
    }
}

struct TokenPair: Decodable {
    let accessToken: String
    let refreshToken: String?
}

extension JSONDecoder {
    static let mb: JSONDecoder = {
        let d = JSONDecoder()
        d.keyDecodingStrategy = .convertFromSnakeCase
        return d
    }()
}

extension JSONEncoder {
    static let mb: JSONEncoder = {
        let e = JSONEncoder()
        e.keyEncodingStrategy = .convertToSnakeCase
        return e
    }()
}
