import Foundation
import UIKit

/// Registers for APNs and posts the device token to the shared notifications
/// service (POST /me/devices, platform=ios) so the backend can send pushes.
final class PushManager: NSObject {
    static let shared = PushManager()

    func registerForPush() {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { granted, _ in
            guard granted else { return }
            DispatchQueue.main.async {
                UIApplication.shared.registerForRemoteNotifications()
            }
        }
    }

    func didRegister(deviceToken: Data) {
        let token = deviceToken.map { String(format: "%02x", $0) }.joined()
        Task {
            struct Body: Encodable { let platform = "ios"; let apnsToken: String }
            _ = try? await MBClient.shared.postRaw("me/devices", body: Body(apnsToken: token))
        }
    }
}
