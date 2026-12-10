"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Tv, Clapperboard, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth";

const tabs = [
  { href: "/", label: "Home", icon: Home },
  { href: "/live", label: "Live TV", icon: Tv },
  { href: "/movies", label: "Movies", icon: Clapperboard },
  { href: "/account", label: "Account", icon: UserRound },
];

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { profile } = useAuth();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href) || (href === "/movies" && path.startsWith("/classics")));
  return (
    <div className="shell">
      <header className="topbar">
        <Link href="/" className="brand">
          <img src="/logo.png" alt="" width={40} height={40} />
          <span>H.M TV</span>
        </Link>
        <Link href="/account" className="avatar" aria-label="Account">
          {profile ? (profile.display_name.trim().charAt(0) || "?").toUpperCase() : <UserRound size={20} />}
        </Link>
      </header>
      {children}
      <nav className="bottomnav" aria-label="Main">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} className={`navtab ${active(t.href) ? "on" : ""}`} aria-current={active(t.href) ? "page" : undefined}>
            <t.icon size={22} />
            <span>{t.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
