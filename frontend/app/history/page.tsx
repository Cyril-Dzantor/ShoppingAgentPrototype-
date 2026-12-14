"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Header from "@/components/Header";
import {
  loadConversations,
  deleteConversation,
  clearAllConversations,
  onStorageChange,
} from "@/lib/store";
import type { Conversation } from "@/lib/types";
import { TrashIcon, HistoryIcon } from "@/components/Icons";

export default function HistoryPage() {
  const [items, setItems] = useState<Conversation[]>([]);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    const refresh = () => setItems(loadConversations());
    refresh();
    return onStorageChange(refresh);
  }, []);

  const filtered = items.filter((c) =>
    c.title.toLowerCase().includes(filter.trim().toLowerCase()),
  );

  const onDelete = (id: string) => {
    if (confirm("Delete this search from history?")) {
      setItems(deleteConversation(id));
    }
  };

  const onClearAll = () => {
    if (confirm("Clear all search history? This cannot be undone.")) {
      clearAllConversations();
      setItems([]);
    }
  };

  return (
    <div className="app-shell">
      <Header onToggleSidebar={() => {}} />
      <div className="app-body no-sidebar">
        <main className="canvas">
          <div className="canvas__scroll">
            <div className="page-shell">
              <div className="page-header">
                <h1 className="page-header__title">Search History</h1>
                <span className="page-header__subtitle">
                  {items.length} {items.length === 1 ? "session" : "sessions"}
                </span>
                {items.length > 0 && (
                  <div className="page-header__actions">
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={onClearAll}
                    >
                      <TrashIcon size={12} />
                      Clear history
                    </button>
                  </div>
                )}
              </div>

              <input
                type="search"
                className="form-input history-filter"
                placeholder="Filter past searches by keyword…"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                aria-label="Filter history"
              />

              {filtered.length === 0 ? (
                <div className="empty-block">
                  <HistoryIcon size={24} style={{ color: "var(--text-faint)" }} />
                  <h2 className="empty-block__title">
                    {items.length === 0
                      ? "Your past product searches will appear here"
                      : "No sessions match your filter"}
                  </h2>
                  <p className="empty-block__text">
                    {items.length === 0
                      ? "Run a search on the main page and it will be saved here automatically, so you can revisit it later without spending live search quota."
                      : "Try a different keyword or clear the filter."}
                  </p>
                  <Link href="/" className="btn btn--primary">
                    Start searching
                  </Link>
                </div>
              ) : (
                <div className="history-list">
                  {filtered.map((c) => (
                    <div key={c.id} className="history-row">
                      <Link
                        href={`/?c=${c.id}`}
                        className="history-row__main"
                        style={{ textDecoration: "none", color: "inherit" }}
                      >
                        <h3 className="history-row__title">{c.title}</h3>
                        <div className="history-row__meta">
                          {c.storeTags.map((s) => (
                            <span key={s} className="pill">
                              {s}
                            </span>
                          ))}
                          <span>{c.listingCount} listings</span>
                          {c.lowestPrice && (
                            <span>· lowest: {c.lowestPrice}</span>
                          )}
                        </div>
                      </Link>
                      <span className="history-row__time">{formatTime(c.updatedAt)}</span>
                      <div className="history-row__actions">
                        <Link href={`/?c=${c.id}`} className="btn btn--sm">
                          Open
                        </Link>
                        <button
                          type="button"
                          className="btn btn--sm"
                          onClick={() => onDelete(c.id)}
                          aria-label="Delete"
                        >
                          <TrashIcon size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return `Today, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
  }
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}
