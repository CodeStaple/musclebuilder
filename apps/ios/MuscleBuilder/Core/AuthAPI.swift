import Foundation

/// Login / signup against /auth/*. On success stores tokens in the Keychain.
enum AuthAPI {
    struct Credentials: Encodable { let email: String; let password: String }
    struct SignupBody: Encodable { let email: String; let password: String; let name: String }

    static func login(email: String, password: String) async throws {
        let tok = try await MBClient.shared.post(
            "auth/login", body: Credentials(email: email, password: password), as: TokenPair.self
        )
        await Auth.shared.setTokens(access: tok.accessToken, refresh: tok.refreshToken)
    }

    static func signup(email: String, password: String, name: String) async throws {
        let tok = try await MBClient.shared.post(
            "auth/signup", body: SignupBody(email: email, password: password, name: name), as: TokenPair.self
        )
        await Auth.shared.setTokens(access: tok.accessToken, refresh: tok.refreshToken)
    }
}
