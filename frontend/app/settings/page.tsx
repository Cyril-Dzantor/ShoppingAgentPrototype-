"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import {
  loadPreferences,
  savePreferences,
  loadUser,
  signOut,
  clearAllConversations,
  clearSavedItems,
  onStorageChange,
  loadUsage,
} from "@/lib/store";
import type { UserPreferences, QuotaUsage } from "@/lib/types";
import { CheckIcon } from "@/components/Icons";

const REGIONS = [
  "Greater Accra",
  "Ashanti (Kumasi)",
  "Western (Takoradi)",
  "Central (Cape Coast)",
  "Northern (Tamale)",
  "All Ghana",
];

export default function SettingsPage() {
  const router = useRouter();
  const [prefs, setPrefs] = useState<UserPreferences>(loadPreferences);
  const [user, setUser] = useState(loadUser());
  const [usage, setUsage] = useState<QuotaUsage>(loadUsage());
  const [confirmSaved, setConfirmSaved] = useState(false);
  const [confirmCleared, setConfirmCleared] = useState(false);

  useEffect(() => {
    const fetchUsage = async () => {
      try {
        const currentUser = loadUser();
        const headers: Record<string, string> = {};
        if (currentUser.tier === "signed-in" && currentUser.email) {
          headers["x-user-id"] = currentUser.email;
        }
        const res = await fetch("/api/usage", { headers, cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setUsage(data);
        }
      } catch {
        // backend offline
      }
    };

    const refresh = () => {
      setUser(loadUser());
      fetchUsage();
    };
    refresh();
    return onStorageChange(refresh);
  }, []);

  const onSavePrefs = () => {
    savePreferences(prefs);
    setConfirmSaved(true);
    setTimeout(() => setConfirmSaved(false), 2500);
  };

  const onClearData = () => {
    if (
      confirm(
        "Clear all local history and saved comparisons? This cannot be undone.",
      )
    ) {
      clearAllConversations();
      clearSavedItems();
      setConfirmCleared(true);
      setTimeout(() => setConfirmCleared(false), 2500);
    }
  };

  const onSignOut = () => {
    signOut();
    setUser({ email: "Guest", tier: "guest" });
    router.push("/");
  };

  const toggleStore = (store: "Jumia Ghana" | "Jiji Ghana" | "Amazon") => {
    const has = prefs.defaultStores.includes(store);
    const next = has
      ? prefs.defaultStores.filter((s) => s !== store)
      : [...prefs.defaultStores, store];
    setPrefs({ ...prefs, defaultStores: next as UserPreferences["defaultStores"] });
  };

  const chatPct = (usage.chatRequests.used / usage.chatRequests.limit) * 100;
  const livePct = (usage.liveSearches.used / usage.liveSearches.limit) * 100;

  return (
    <div className="app-shell">
      <Header onToggleSidebar={() => {}} />
      <div className="app-body no-sidebar">
        <main className="canvas">
          <div className="canvas__scroll">
            <div className="page-shell">
              <div className="page-header">
                <h1 className="page-header__title">Settings &amp; Usage</h1>
                <span className="page-header__subtitle">
                  {user.tier === "signed-in"
                    ? `Signed in as ${user.email}`
                    : "Guest mode"}
                </span>
              </div>

              {/* Default search preferences */}
              <section className="settings-section">
                <div className="settings-section__head">
                  <h2 className="settings-section__title">Default Search Preferences</h2>
                  <span className="settings-section__desc">
                    Applied to new conversations and follow-up searches.
                  </span>
                </div>
                <div className="settings-section__body">
                  {/* Default active stores hidden pre-search
                  <div className="settings-row">
                    <div>
                      <div className="settings-row__label">Default active stores</div>
                      <div className="settings-row__hint">
                        Which marketplaces are queried by default.
                      </div>
                    </div>
                    <div>
                      {(["Jumia Ghana", "Jiji Ghana", "Amazon"] as const).map((s) => (
                        <div key={s} className="filter-row">
                          <label>
                            <input
                              type="checkbox"
                              checked={prefs.defaultStores.includes(s)}
                              onChange={() => toggleStore(s)}
                            />
                            <span>{s}</span>
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                  */}

                  <div className="settings-row">
                    <div>
                      <div className="settings-row__label">Default condition filter</div>
                      <div className="settings-row__hint">
                        Pre-filter listings shown in results.
                      </div>
                    </div>
                    <div className="segmented">
                      {(["all", "new", "used"] as const).map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`segmented__btn ${
                            prefs.defaultCondition === c ? "is-active" : ""
                          }`}
                          onClick={() =>
                            setPrefs({
                              ...prefs,
                              defaultCondition: c,
                            })
                          }
                        >
                          {c === "all" ? "All" : c === "new" ? "Brand New" : "Second-hand"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="settings-row">
                    <div>
                      <div className="settings-row__label">Default sort order</div>
                      <div className="settings-row__hint">
                        Initial ordering of result cards.
                      </div>
                    </div>
                    <select
                      className="select-input"
                      value={prefs.defaultSort}
                      onChange={(e) =>
                        setPrefs({
                          ...prefs,
                          defaultSort: e.target.value as UserPreferences["defaultSort"],
                        })
                      }
                    >
                      <option value="store">Store Default</option>
                      <option value="asc">Price: Low to High</option>
                      <option value="desc">Price: High to Low</option>
                    </select>
                  </div>

                  <div className="settings-row">
                    <div>
                      <div className="settings-row__label">Preferred region</div>
                      <div className="settings-row__hint">
                        Used to bias listing locations and shipping estimates.
                      </div>
                    </div>
                    <select
                      className="select-input"
                      value={prefs.preferredRegion}
                      onChange={(e) =>
                        setPrefs({ ...prefs, preferredRegion: e.target.value })
                      }
                    >
                      {REGIONS.map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <button
                      type="button"
                      className="btn btn--primary"
                      onClick={onSavePrefs}
                    >
                      Save preferences
                    </button>
                    {confirmSaved && (
                      <span className="settings-inline-confirm">
                        <CheckIcon size={12} />
                        Preferences saved
                      </span>
                    )}
                  </div>
                </div>
              </section>

              {/* Usage & Rate Limits */}
              <section className="settings-section">
                <div className="settings-section__head">
                  <h2 className="settings-section__title">Usage &amp; Rate Limits</h2>
                  <span className="settings-section__desc">
                    Sliding 60-second window · resets automatically.
                  </span>
                </div>
                <div className="settings-section__body">
                  <div className="quota-row">
                    <div className="quota-row__head">
                      <span className="quota-row__label">Chat requests</span>
                      <span className="quota-row__count">
                        {usage.chatRequests.used} / {usage.chatRequests.limit} this minute
                      </span>
                    </div>
                    <div className="quota-bar">
                      <div
                        className={`quota-bar__fill ${
                          chatPct >= 80 ? "quota-bar__fill--danger" : chatPct >= 50 ? "quota-bar__fill--warn" : ""
                        }`}
                        style={{ width: `${Math.min(chatPct, 100)}%` }}
                      />
                    </div>
                  </div>

                  <div className="quota-row">
                    <div className="quota-row__head">
                      <span className="quota-row__label">Live searches</span>
                      <span className="quota-row__count">
                        {usage.liveSearches.used} / {usage.liveSearches.limit} this minute
                      </span>
                    </div>
                    <div className="quota-bar">
                      <div
                        className={`quota-bar__fill ${
                          livePct >= 80 ? "quota-bar__fill--danger" : livePct >= 50 ? "quota-bar__fill--warn" : ""
                        }`}
                        style={{ width: `${Math.min(livePct, 100)}%` }}
                      />
                    </div>
                  </div>

                  <div className="settings-note">
                    Repeat searches within the 12-hour cache window do not consume live search quota.
                  </div>
                </div>
              </section>

              {/* Account & Data */}
              <section className="settings-section">
                <div className="settings-section__head">
                  <h2 className="settings-section__title">Account &amp; Data</h2>
                  <span className="settings-section__desc">
                    Account tier and local data controls.
                  </span>
                </div>
                <div className="settings-section__body">
                  <div className="settings-row">
                    <div>
                      <div className="settings-row__label">Account tier</div>
                      <div className="settings-row__hint">
                        {user.tier === "signed-in"
                          ? "Higher per-minute limits, synced across devices."
                          : "IP-level rate limits, local-only history."}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 13, color: "var(--text-primary)" }}>
                        {user.tier === "signed-in" ? "Signed-in user" : "Guest"}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                        {user.email}
                      </div>
                    </div>
                  </div>

                  <div className="settings-row">
                    <div>
                      <div className="settings-row__label">Clear local data</div>
                      <div className="settings-row__hint">
                        Removes all conversations and saved comparisons from this browser.
                      </div>
                    </div>
                    <div>
                      <button type="button" className="btn" onClick={onClearData}>
                        Clear local history &amp; saved items
                      </button>
                      {confirmCleared && (
                        <span className="settings-inline-confirm">
                          <CheckIcon size={12} />
                          Local data cleared
                        </span>
                      )}
                    </div>
                  </div>

                  {user.tier === "signed-in" && (
                    <div className="settings-row">
                      <div>
                        <div className="settings-row__label">Sign out</div>
                        <div className="settings-row__hint">
                          Returns you to guest mode with IP-level rate limits.
                        </div>
                      </div>
                      <button type="button" className="btn" onClick={onSignOut}>
                        Sign out
                      </button>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
