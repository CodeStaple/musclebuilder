"use client";

import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { clearTokens, getToken } from "@/core/api-client";
import Link from "next/link";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const signedIn = typeof window !== "undefined" && !!getToken();

  const signOut = () => {
    clearTokens();
    router.push("/login");
  };

  return (
    <div className="p-6 max-w-2xl space-y-8">
      <h1 className="text-2xl font-bold">Settings</h1>
      {[
        { title: "Account", items: ["Email", "Change password", "Sign out"] },
        { title: "Profile", items: ["Name", "Sex", "DOB", "Height", "Weight", "Body fat %"] },
        { title: "Preferences", items: ["Units (kg/lb)", "Locale", "Theme", "Color palette", "Reduced motion"] },
        { title: "Avatar", items: ["Default mode", "Default animation", "Auto-rotate"] },
        { title: "AI", items: ["Reasoning effort", "Show reasoning by default"] },
        { title: "Recovery Model", items: ["Per-muscle τ override (advanced)"] },
        { title: "Notifications", items: ["Rest timer sound", "Daily check-in reminder"] },
        { title: "Data", items: ["Export data (GDPR)", "Delete account"] },
      ].map((section) => (
        <section key={section.title} className="rounded-xl border border-zinc-800 p-4">
          <h2 className="mb-3 font-medium text-red-400">{section.title}</h2>
          <ul className="space-y-2">
            {section.items.map((item) => (
              <li key={item} className="flex items-center justify-between text-sm text-zinc-300">
                <span>{item}</span>
                {item === "Theme" ? (
                  <select value={theme} onChange={(e) => setTheme(e.target.value)} className="rounded bg-zinc-900 px-2 py-1 text-xs">
                    <option value="dark">Dark</option>
                    <option value="light">Light</option>
                    <option value="system">System</option>
                  </select>
                ) : item === "Sign out" ? (
                  signedIn ? (
                    <button type="button" onClick={signOut} className="text-xs text-red-400 hover:underline">
                      Sign out
                    </button>
                  ) : (
                    <Link href="/login" className="text-xs text-red-400 hover:underline">
                      Sign in
                    </Link>
                  )
                ) : (
                  <span className="text-zinc-600">→</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
