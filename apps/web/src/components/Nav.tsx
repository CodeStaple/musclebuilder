"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dumbbell, Calendar, Apple, Activity, BookOpen, Settings, Heart, Camera } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Dashboard", icon: Activity },
  { href: "/avatar", label: "Avatar", icon: Camera },
  { href: "/schedule", label: "Schedule", icon: Calendar },
  { href: "/workouts", label: "Workouts", icon: Dumbbell },
  { href: "/nutrition", label: "Nutrition", icon: Apple },
  { href: "/progress", label: "Progress", icon: Activity },
  { href: "/equipment", label: "Equipment", icon: Dumbbell },
  { href: "/library", label: "Library", icon: BookOpen },
  { href: "/health", label: "Apple Health", icon: Heart },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Nav({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  return (
    <nav className={cn("flex flex-col gap-1 p-2", compact && "items-center")}>
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            title={compact ? label : undefined}
            className={cn(
              "flex items-center rounded-lg text-sm transition-colors",
              compact ? "justify-center p-2.5" : "gap-2 px-3 py-2",
              active ? "bg-red-600/20 text-red-400" : "text-zinc-400 hover:bg-zinc-800 hover:text-white",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!compact && label}
          </Link>
        );
      })}
    </nav>
  );
}
