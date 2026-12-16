"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Header from "@/components/Header";
import Sidebar, { DEFAULT_FILTERS, type FilterState } from "@/components/Sidebar";
import ChatFeed from "@/components/ChatFeed";
import Composer from "@/components/Composer";
import { SkeletonCards } from "@/components/SkeletonCards";
import { SearchIcon, SendIcon } from "@/components/Icons";
import { SAMPLE_PROMPTS } from "@/lib/constants";
import {
  loadSavedItems,
  loadConversations,
  upsertConversation,
  saveActiveConversationId,
  loadActiveConversationId,
  loadUser,
  onStorageChange,
} from "@/lib/store";
import type { ChatTurn, Conversation, SavedItem, RateLimitError } from "@/lib/types";

function HomePageContent() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [saved, setSaved] = useState<SavedItem[]>([]);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [rateLimit, setRateLimit] = useState<{ retry_after: number } | null>(null);
  const [initialAmazon, setInitialAmazon] = useState(false);
  const searchParams = useSearchParams();
  const scrollRef = useRef<HTMLDivElement>(null);
  const loadedFromUrl = useRef(false);

  // Initialize saved + active conversation
  useEffect(() => {
    setSaved(loadSavedItems());
    const unsub = onStorageChange(() => setSaved(loadSavedItems()));
    return unsub;
  }, []);

  // Load conversation from ?c=... if present
  useEffect(() => {
    if (loadedFromUrl.current) return;
    loadedFromUrl.current = true;
    const cId = searchParams.get("c");
    if (cId) {
      const conv = loadConversations().find((c) => c.id === cId);
      if (conv) {
        setTurns(conv.turns);
        setActiveConvId(conv.id);
        saveActiveConversationId(conv.id);
        return;
      }
    }
    // Restore active conv if any
    const active = loadActiveConversationId();
    if (active) {
      const conv = loadConversations().find((c) => c.id === active);
      if (conv) {
        setTurns(conv.turns);
        setActiveConvId(conv.id);
      }
    }
  }, [searchParams]);

  // Reset filters handler (raised by ChatFeed "Reset filters" button)
  useEffect(() => {
    const handler = () => setFilters(DEFAULT_FILTERS);
    window.addEventListener("gpc:reset-filters", handler);
    return () => window.removeEventListener("gpc:reset-filters", handler);
  }, []);

  // Auto-scroll to bottom when feed grows
  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [turns, loading]);

  const persistConversation = useCallback(
    (nextTurns: ChatTurn[], query?: string) => {
      const convId =
        activeConvId ?? `conv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const existing = loadConversations().find((c) => c.id === convId);
      const title =
        existing?.title ||
        query ||
        nextTurns.find((t) => t.role === "user")?.content ||
        "New search";
      const storeTags = Array.from(
        new Set(
          nextTurns
            .flatMap((t) => t.listings ?? [])
            .map((l) => l.store),
        ),
      );
      const allListings = nextTurns.flatMap((t) => t.listings ?? []);
      const conv: Conversation = {
        id: convId,
        title: title.length > 60 ? title.slice(0, 57) + "…" : title,
        turns: nextTurns,
        storeTags,
        listingCount: allListings.length,
        lowestPrice: findLowestPrice(allListings),
        createdAt: existing?.createdAt ?? Date.now(),
        updatedAt: Date.now(),
      };
      upsertConversation(conv);
      saveActiveConversationId(convId);
      setActiveConvId(convId);
    },
    [activeConvId],
  );

  const runQuery = useCallback(
    async (text: string, includeAmazon: boolean, disambiguationPick?: string) => {
      setLoading(true);
      setRateLimit(null);

      const userTurn: ChatTurn = {
        id: `t_${Date.now()}_u`,
        role: "user",
        content: text,
        createdAt: Date.now(),
      };
      const turnsWithUser = [...turns, userTurn];
      setTurns(turnsWithUser);

      // Persist immediately so the sidebar list updates
      persistConversation(turnsWithUser, disambiguationPick || text);

      try {
        const user = loadUser();
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (user.tier === "signed-in" && user.email) {
          headers["x-user-id"] = user.email;
        }

        const res = await fetch("/api/chat", {
          method: "POST",
          headers,
          body: JSON.stringify({
            query: text,
            includeAmazon,
            disambiguationPick,
            history: turns.slice(-6).map((t) => ({
              role: t.role,
              content: t.content,
            })),
          }),
        });

        if (res.status === 429) {
          const err: RateLimitError = await res.json();
          setRateLimit({ retry_after: err.retry_after });
          setTurns(turns);
          setLoading(false);
          return;
        }

        const data = await res.json();
        const assistantTurn: ChatTurn = {
          id: `t_${Date.now()}_a`,
          role: "assistant",
          content: data.content,
          listings: data.listings,
          unavailable_stores: data.unavailable_stores,
          cached: data.cached,
          disambiguation_options: data.disambiguation_options,
          createdAt: Date.now(),
        };
        const finalTurns = [...turnsWithUser, assistantTurn];
        setTurns(finalTurns);
        persistConversation(finalTurns, disambiguationPick || text);
        window.dispatchEvent(new CustomEvent("gpc:storage", { detail: { key: "usage" } }));
      } catch (err) {
        const assistantTurn: ChatTurn = {
          id: `t_${Date.now()}_e`,
          role: "assistant",
          content:
            "### Network error\n\nCould not reach the live search service. Please try again in a moment.",
          listings: [],
          createdAt: Date.now(),
        };
        setTurns([...turnsWithUser, assistantTurn]);
      } finally {
        setLoading(false);
      }
    },
    [turns, persistConversation],
  );

  const onSubmitSearch = (text: string, includeAmazon: boolean) => {
    setInitialAmazon(includeAmazon);
    runQuery(text, includeAmazon);
  };

  const onDisambiguationPick = (option: string) => {
    runQuery(option, initialAmazon, option);
  };

  const onNewConversation = () => {
    setTurns([]);
    setActiveConvId(null);
    saveActiveConversationId(null);
    setFilters(DEFAULT_FILTERS);
  };

  const hasTurns = turns.length > 0;

  return (
    <div className="app-shell">
      <Header onToggleSidebar={() => setSidebarOpen((v) => !v)} />
      <div className="app-body">
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          filters={filters}
          onFiltersChange={setFilters}
          onNewConversation={onNewConversation}
        />
        <main className="canvas">
          <div className="canvas__scroll" ref={scrollRef}>
            <div className="canvas__inner">
              {!hasTurns ? (
                <EmptyState onSubmit={(t) => onSubmitSearch(t, false)} rateLimit={rateLimit} />
              ) : (
                <>
                  <ChatFeed
                    turns={turns}
                    saved={saved}
                    onSavedChange={setSaved}
                    filters={filters}
                    onDisambiguationPick={onDisambiguationPick}
                  />
                  {loading && <SkeletonCards count={3} />}
                </>
              )}
            </div>
          </div>
          {hasTurns && (
            <Composer
              onSubmit={onSubmitSearch}
              disabled={loading}
              rateLimit={rateLimit}
              initialIncludeAmazon={initialAmazon}
            />
          )}
        </main>
      </div>
    </div>
  );
}

function EmptyState({
  onSubmit,
  rateLimit,
}: {
  onSubmit: (text: string) => void;
  rateLimit: { retry_after: number } | null;
}) {
  const [value, setValue] = useState("");
  const submit = () => {
    const v = value.trim();
    if (!v) return;
    onSubmit(v);
  };

  return (
    <div className="empty-state">
      <div className="empty-state__eyebrow">Live price comparison · Ghana</div>
      <h1 className="empty-state__title">
        Compare live prices across Ghana.
      </h1>
      <p className="empty-state__subtitle">
        Search Jumia Ghana, Jiji Ghana, and Amazon in real time with automatic scam-price alerts.
      </p>

      {rateLimit && (
        <div className="rate-limit-banner" role="alert" style={{ marginBottom: 12 }}>
          Search limit reached. Please wait {Math.ceil(rateLimit.retry_after)}s before searching again.
        </div>
      )}

      <div className="search-box">
        <input
          type="text"
          className="search-box__input"
          placeholder="Search for any product (e.g. PS5 Slim, air fryer, iPhone 13)…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          aria-label="Search for a product"
          autoFocus
        />
        <button
          type="button"
          className="search-box__btn"
          onClick={submit}
          disabled={!value.trim()}
        >
          <SearchIcon size={14} />
          Search
        </button>
      </div>

      <div className="prompt-chips">
        {SAMPLE_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            className="prompt-chip"
            onClick={() => onSubmit(p)}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="capability-strip">
        <div className="capability-strip__item">
          <span className="capability-strip__dot" />
          Parallel live pricing
        </div>
        <div className="capability-strip__item">
          <span className="capability-strip__dot" />
          Accessory auto-filtering
        </div>
        <div className="capability-strip__item">
          <span className="capability-strip__dot" />
          &gt;60% price anomaly alerts
        </div>
        <div className="capability-strip__item">
          <span className="capability-strip__dot" />
          Direct store checkout
        </div>
      </div>
    </div>
  );
}

function findLowestPrice(listings: Array<{ price: string; store: string; is_anomaly: boolean }>): string | undefined {
  const clean = listings.filter((l) => !l.is_anomaly);
  if (clean.length === 0) return undefined;
  const nums = clean
    .map((l) => {
      const m = l.price.replace(/[^\d.]/g, "");
      const n = parseFloat(m);
      return isNaN(n) ? Infinity : n;
    });
  const minIdx = nums.indexOf(Math.min(...nums));
  return clean[minIdx]?.price;
}

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <HomePageContent />
    </Suspense>
  );
}
