"use client";

import { useState } from "react";
import type { ChatTurn, ProductListing, SavedItem } from "@/lib/types";
import ProductCard from "./ProductCard";
import Markdown from "./Markdown";
import type { FilterState } from "./Sidebar";
import { priceToNumber } from "./ProductCard";
import { GridIcon, ListIcon, InfoIcon, AlertTriangleIcon } from "./Icons";

interface ChatFeedProps {
  turns: ChatTurn[];
  saved: SavedItem[];
  onSavedChange: (next: SavedItem[]) => void;
  filters: FilterState;
  onDisambiguationPick: (option: string) => void;
}

export default function ChatFeed({
  turns,
  saved,
  onSavedChange,
  filters,
  onDisambiguationPick,
}: ChatFeedProps) {
  return (
    <div className="feed">
      {turns.map((turn) => (
        <Turn
          key={turn.id}
          turn={turn}
          saved={saved}
          onSavedChange={onSavedChange}
          filters={filters}
          onDisambiguationPick={onDisambiguationPick}
        />
      ))}
    </div>
  );
}

function Turn({
  turn,
  saved,
  onSavedChange,
  filters,
  onDisambiguationPick,
}: {
  turn: ChatTurn;
  saved: SavedItem[];
  onSavedChange: (n: SavedItem[]) => void;
  filters: FilterState;
  onDisambiguationPick: (o: string) => void;
}) {
  if (turn.role === "user") {
    return (
      <div className="turn">
        <div className="turn__role">You</div>
        <div className="user-msg">{turn.content}</div>
      </div>
    );
  }

  const all = turn.listings ?? [];
  const filtered = applyFilters(all, filters);
  const isFiltered = filtered.length < all.length;

  return (
    <div className="turn">
      <div className="turn__role">Assistant</div>
      <div className="assistant-block">
        {turn.unavailable_stores && turn.unavailable_stores.length > 0 && (
          <div className="notice notice--info">
            <InfoIcon size={14} />
            <span>
              {turn.unavailable_stores.join(", ")}{" "}
              {turn.unavailable_stores.length === 1 ? "is" : "are"} temporarily unavailable.
              Showing live results from the remaining stores.
            </span>
          </div>
        )}

        {turn.cached && (
          <div className="notice">
            <span className="notice__tag">Cached</span>
            <span>Served from the 12-hour result cache — no live search quota consumed.</span>
          </div>
        )}

        {filtered.length > 0 && (
          <ListingsSection
            listings={filtered}
            totalCount={all.length}
            isFiltered={isFiltered}
            saved={saved}
            onSavedChange={onSavedChange}
          />
        )}

        {turn.disambiguation_options && turn.disambiguation_options.length > 0 && (
          <div className="disambig">
            <p className="disambig__question">
              Which variant did you mean? Pick one to narrow the comparison.
            </p>
            <div className="disambig__options">
              {turn.disambiguation_options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className="disambig__chip"
                  onClick={() => onDisambiguationPick(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {turn.content && <Markdown text={turn.content} />}
      </div>
    </div>
  );
}

function ListingsSection({
  listings,
  totalCount,
  isFiltered,
  saved,
  onSavedChange,
}: {
  listings: ProductListing[];
  totalCount: number;
  isFiltered: boolean;
  saved: SavedItem[];
  onSavedChange: (n: SavedItem[]) => void;
}) {
  const [view, setView] = useState<"grid" | "list">("grid");
  const onReset = () => {
    // Reset filters globally — emit a custom event the page listens for.
    window.dispatchEvent(new CustomEvent("gpc:reset-filters"));
  }
  return (
    <div className="listings">
      <div className="listings__header">
        <h4 className="listings__title">
          Showing {listings.length} of {totalCount} live listings
        </h4>
        {isFiltered && (
          <button type="button" className="text-btn" onClick={onReset}>
            Reset filters
          </button>
        )}
        <div className="listings__tools">
          <button
            type="button"
            className={`icon-btn ${view === "grid" ? "is-active" : ""}`}
            onClick={() => setView("grid")}
            aria-label="Grid view"
            title="Grid view"
          >
            <GridIcon size={14} />
          </button>
          <button
            type="button"
            className={`icon-btn ${view === "list" ? "is-active" : ""}`}
            onClick={() => setView("list")}
            aria-label="List view"
            title="List view"
          >
            <ListIcon size={14} />
          </button>
        </div>
      </div>
      <div className={`listings__grid ${view === "list" ? "is-list" : ""}`}>
        {listings.map((item, i) => (
          <ProductCard
            key={`${item.store}-${item.title}-${i}`}
            item={item}
            saved={saved}
            onSavedChange={onSavedChange}
            view={view}
          />
        ))}
      </div>
    </div>
  );
}

function applyFilters(listings: ProductListing[], f: FilterState): ProductListing[] {
  let result = listings.filter((l) => f.stores.includes(l.store));

  if (f.condition === "new") {
    result = result.filter((l) => l.condition === "Brand New");
  } else if (f.condition === "used") {
    result = result.filter(
      (l) => l.condition === "Used" || l.condition === "Foreign Used",
    );
  }

  if (f.hideAnomalies) {
    result = result.filter((l) => !l.is_anomaly);
  }

  if (f.sort !== "store") {
    result = [...result].sort((a, b) => {
      const pa = priceToNumber(a.price) ?? Infinity;
      const pb = priceToNumber(b.price) ?? Infinity;
      // Amazon USD ($499) and GHS prices mixed — best-effort sort by numeric part.
      return f.sort === "asc" ? pa - pb : pb - pa;
    });
  }

  return result;
}
