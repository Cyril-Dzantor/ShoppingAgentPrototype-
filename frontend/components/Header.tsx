"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { loadSavedItems, onStorageChange, loadUser, saveUser } from "@/lib/store";
import { MenuIcon } from "./Icons";

export default function Header({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const pathname = usePathname();
  const [savedCount, setSavedCount] = useState(0);
  const [usage, setUsage] = useState({ used: 0, limit: 5 });
  const [user, setUser] = useState(loadUser());

  useEffect(() => {
    const syncAuthAndUsage = async () => {
      try {
        const [meRes, usageRes] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetch("/api/usage", { cache: "no-store" }),
        ]);
        if (meRes.ok) {
          const meData = await meRes.json();
          const current = loadUser();
          if (current.email !== meData.email || current.tier !== meData.tier) {
            saveUser({ email: meData.email, tier: meData.tier });
          }
          setUser({ email: meData.email, tier: meData.tier });
        }
        if (usageRes.ok) {
          const usageData = await usageRes.json();
          if (usageData.liveSearches) setUsage(usageData.liveSearches);
        }
      } catch {
        // backend offline
      }
    };

    const refresh = () => {
      setSavedCount(loadSavedItems().length);
      setUser(loadUser());
      syncAuthAndUsage();
    };
    refresh();
    return onStorageChange(refresh);
  }, []);

  const isAuthPage = pathname === "/login" || pathname === "/signup";

  if (isAuthPage) {
    // Light header on auth pages: brand only
    return (
      <header className="app-header">
        <Link href="/" className="app-header__brand">
          <span className="app-header__brand-mark">G</span>
          <span>Ghana Price Compare</span>
        </Link>
        <div className="app-header__right">
          <Link href="/login" className="app-header__nav-link">
            Sign in
          </Link>
        </div>
      </header>
    );
  }

  return (
    <header className="app-header">
      <button
        type="button"
        className="app-header__menu-toggle"
        aria-label="Toggle filters"
        onClick={onToggleSidebar}
      >
        <MenuIcon size={18} />
      </button>
      <Link href="/" className="app-header__brand">
        <span className="app-header__brand-mark">G</span>
        <span>Ghana Price Compare</span>
      </Link>

      <nav className="app-header__nav">
        <Link
          href="/"
          className={`app-header__nav-link ${pathname === "/" ? "is-active" : ""}`}
        >
          Search
        </Link>
        <Link
          href="/compare"
          className={`app-header__nav-link ${pathname === "/compare" ? "is-active" : ""}`}
        >
          Compare
          <span
            className={`app-header__nav-badge ${savedCount > 0 ? "is-populated" : ""}`}
          >
            {savedCount}
          </span>
        </Link>
        <Link
          href="/history"
          className={`app-header__nav-link ${pathname === "/history" ? "is-active" : ""}`}
        >
          History
        </Link>
      </nav>

      <div className="app-header__right">
        <div className="app-header__quota">
          <strong>{Math.max(usage.limit - usage.used, 0)}</strong> / {usage.limit} searches left
        </div>
        {user.tier === "signed-in" ? (
          <Link href="/settings" aria-label="Account">
            <span className="app-header__avatar">
              {user.email.slice(0, 2).toUpperCase()}
            </span>
          </Link>
        ) : (
          <Link href="/login" className="app-header__signin">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
