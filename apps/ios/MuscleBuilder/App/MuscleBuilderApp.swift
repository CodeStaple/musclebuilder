import SwiftUI
import UIKit

/// AppDelegate bridges UIKit-only APNs callbacks into our PushManager.
final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        PushManager.shared.didRegister(deviceToken: deviceToken)
    }

    func application(_ application: UIApplication,
                     didFailToRegisterForRemoteNotificationsWithError error: Error) {
        // Non-fatal: the app works without push.
    }
}

@main
struct MuscleBuilderApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate

    var body: some Scene {
        WindowGroup {
            RootView()
                .preferredColorScheme(.dark)
                .task {
                    if await Auth.shared.isAuthed {
                        PushManager.shared.registerForPush()
                    }
                }
        }
    }
}
