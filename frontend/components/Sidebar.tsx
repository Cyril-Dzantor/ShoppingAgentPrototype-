"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  loadConversations,
  loadPreferences,
  savePreferences,
} from "@/lib/store";
import type { UserPreferences } from "@/lib/types";

export interface FilterState {
  stores: ("Jumia Ghana" | "Jiji Ghana" | "Amazon")[];
  condition: "all" | "new" | "used";
  sort: "store" | "asc" | "desc";
  hideAnomalies: boolean;
}

export const DEFAULT_FILTERS: FilterState = {
  stores: ["Jumia Ghana", "Jiji Ghana", "Amazon"],
  condition: "all",
  sort: "store",
  hideAnomalies: false,
};

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
  onNewConversation: () => void;
}

export default function Sidebar({
  isOpen,
  onClose,
  filters,
  onFiltersChange,
  onNewConversation,
}: SidebarProps) {
  const [recent, setRecent] = useState(loadConversations().slice(0, 5));

  useEffect(() => {
    const refresh = () => setRecent(loadConversations().slice(0, 5));
    refresh();
    const interval = setInterval(refresh, 4000);
    return () => clearInterval(interval);
  }, []);

  const toggleStore = (store: "Jumia Ghana" | "Jiji Ghana" | "Amazon") => {
    const has = filters.stores.includes(store);
    const next = has
      ? filters.stores.filter((s) => s !== store)
      : [...filters.stores, store];
    onFiltersChange({ ...filters, stores: next as FilterState["stores"] });
  };

  const setCondition = (condition: FilterState["condition"]) => {
    onFiltersChange({ ...filters, condition });
  };

  const setSort = (sort: FilterState["sort"]) => {
    onFiltersChange({ ...filters, sort });
  };

  const toggleAnomaly = () => {
    onFiltersChange({ ...filters, hideAnomalies: !filters.hideAnomalies });
  };

  return (
    <>
      {isOpen && <div className="scrim is-open" onClick={onClose} aria-hidden="true" />}
      <aside className={`sidebar ${isOpen ? "is-open" : ""}`} aria-label="Filters">
        <div className="sidebar__section">
          <button
            type="button"
            className="new-chat-btn"
            onClick={() => {
              onNewConversation();
              onClose();
            }}
          >
            New conversation
          </button>
        </div>

        {/* Store selection hidden pre-search so users focus on results rather than channels
        <div className="sidebar__section">
          <h3 className="sidebar__title">Stores</h3>
          {(["Jumia Ghana", "Jiji Ghana", "Amazon"] as const).map((store) => (
            <div key={store} className="filter-row">
              <label>
                <input
                  type="checkbox"
                  checked={filters.stores.includes(store)}
                  onChange={() => toggleStore(store)}
                />
                <span>{store}</span>
              </label>
            </div>
          ))}
        </div>
        */}

        <div className="sidebar__section">
          <h3 className="sidebar__title">Condition</h3>
          <div className="segmented" role="radiogroup" aria-label="Condition">
            {(["all", "new", "used"] as const).map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={filters.condition === c}
                className={`segmented__btn ${filters.condition === c ? "is-active" : ""}`}
                onClick={() => setCondition(c)}
              >
                {c === "all" ? "All" : c === "new" ? "Brand New" : "Second-hand"}
              </button>
            ))}
          </div>
        </div>

        <div className="sidebar__section">
          <h3 className="sidebar__title">Sort by Price</h3>
          <select
            className="select-input"
            value={filters.sort}
            onChange={(e) => setSort(e.target.value as FilterState["sort"])}
            aria-label="Sort by"
          >
            <option value="store">Store Default</option>
            <option value="asc">Price: Low to High</option>
            <option value="desc">Price: High to Low</option>
          </select>
        </div>

        <div className="sidebar__section">
          <h3 className="sidebar__title">Safety</h3>
          <div className="filter-row">
            <label>
              <input
                type="checkbox"
                checked={filters.hideAnomalies}
                onChange={toggleAnomaly}
              />
              <span>Hide flagged price anomalies</span>
            </label>
          </div>
        </div>

        {recent.length > 0 && (
          <div className="sidebar__section">
            <h3 className="sidebar__title">Recent Searches</h3>
            <ul className="recent-list">
              {recent.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/?c=${c.id}`}
                    className="recent-list__item"
                    onClick={onClose}
                  >
                    <span className="recent-list__item-title">{c.title}</span>
                    <span className="recent-list__item-meta">
                      {c.listingCount} listings · {formatRelative(c.updatedAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </>
  );
}

function formatRelative(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  return `${days}d ago`;
}
