import Foundation
import Security

/// Keychain-backed token storage + observable auth state.
@MainActor
final class Auth: ObservableObject {
    static let shared = Auth()

    @Published private(set) var isAuthed: Bool = false

    private let accessKey = "mb.access"
    private let refreshKey = "mb.refresh"

    init() {
        isAuthed = accessToken != nil
    }

    var accessToken: String? { Keychain.read(accessKey) }
    var refreshToken: String? { Keychain.read(refreshKey) }

    func setTokens(access: String, refresh: String?) {
        Keychain.set(access, for: accessKey)
        if let refresh { Keychain.set(refresh, for: refreshKey) }
        isAuthed = true
    }

    func clear() {
        Keychain.delete(accessKey)
        Keychain.delete(refreshKey)
        isAuthed = false
    }
}

/// Minimal Keychain helper (generic password items).
enum Keychain {
    static func set(_ value: String, for key: String) {
        let data = Data(value.utf8)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrAccount as String: key,
        ]
        SecItemDelete(query as CFDictionary)
        var attrs = query
        attrs[kSecValueData as String] = data
        attrs[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
        SecItemAdd(attrs as CFDictionary, nil)
    }

    static func read(_ key: String) -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrAccount as String: key,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var out: AnyObject?
        guard SecItemCopyMatching(query as CFDictionary, &out) == errSecSuccess,
              let data = out as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    static func delete(_ key: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrAccount as String: key,
        ]
        SecItemDelete(query as CFDictionary)
    }
}
