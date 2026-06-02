import SwiftUI

struct LoginView: View {
    @State private var email = ""
    @State private var password = ""
    @State private var name = ""
    @State private var isSignup = false
    @State private var error: String?
    @State private var busy = false

    var body: some View {
        VStack(spacing: 16) {
            Spacer()
            Text("MuscleBuilder").font(.largeTitle.bold())
            Text(isSignup ? "Create your account" : "Welcome back").foregroundStyle(.secondary)

            VStack(spacing: 12) {
                if isSignup {
                    TextField("Name", text: $name)
                        .textContentType(.name)
                        .textFieldStyle(.roundedBorder)
                }
                TextField("Email", text: $email)
                    .textContentType(.emailAddress)
                    .keyboardType(.emailAddress)
                    .autocapitalization(.none)
                    .textFieldStyle(.roundedBorder)
                SecureField("Password", text: $password)
                    .textContentType(isSignup ? .newPassword : .password)
                    .textFieldStyle(.roundedBorder)
            }
            .padding(.horizontal)

            if let error {
                Text(error).font(.footnote).foregroundStyle(.red)
            }

            Button(action: submit) {
                Text(busy ? "…" : (isSignup ? "Sign up" : "Sign in"))
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .tint(.red)
            .padding(.horizontal)
            .disabled(busy || email.isEmpty || password.isEmpty)

            Button(isSignup ? "Have an account? Sign in" : "New here? Create an account") {
                isSignup.toggle()
            }
            .font(.footnote)
            Spacer()
        }
    }

    private func submit() {
        busy = true
        error = nil
        Task {
            do {
                if isSignup {
                    try await AuthAPI.signup(email: email, password: password, name: name.isEmpty ? "Athlete" : name)
                } else {
                    try await AuthAPI.login(email: email, password: password)
                }
                PushManager.shared.registerForPush()
            } catch {
                self.error = "Could not authenticate. Check your details."
            }
            busy = false
        }
    }
}
