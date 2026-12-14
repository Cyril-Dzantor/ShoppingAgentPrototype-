import type {
  Conversation,
  ProductListing,
  SavedItem,
  UserPreferences,
  QuotaUsage,
} from "./types";

const KEYS = {
  conversations: "gpc_conversations",
  saved: "gpc_saved_items",
  prefs: "gpc_preferences",
  activeConv: "gpc_active_conv",
  user: "gpc_user",
};

function safeGet<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSet<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    // Notify other components in the same window
    window.dispatchEvent(new CustomEvent("gpc:storage", { detail: { key } }));
  } catch {
    // ignore quota errors
  }
}

// ---- Conversations ----
export function loadConversations(): Conversation[] {
  return safeGet<Conversation[]>(KEYS.conversations, []);
}

export function saveConversations(items: Conversation[]): void {
  safeSet(KEYS.conversations, items);
}

export function loadActiveConversationId(): string | null {
  return safeGet<string | null>(KEYS.activeConv, null);
}

export function saveActiveConversationId(id: string | null): void {
  safeSet(KEYS.activeConv, id);
}

export function upsertConversation(conv: Conversation): Conversation[] {
  const items = loadConversations();
  const idx = items.findIndex((c) => c.id === conv.id);
  if (idx >= 0) items[idx] = conv;
  else items.unshift(conv);
  // Keep most recent 25
  const trimmed = items.slice(0, 25);
  saveConversations(trimmed);
  return trimmed;
}

export function deleteConversation(id: string): Conversation[] {
  const items = loadConversations().filter((c) => c.id !== id);
  saveConversations(items);
  return items;
}

export function clearAllConversations(): void {
  saveConversations([]);
}

// ---- Saved comparison items ----
export function loadSavedItems(): SavedItem[] {
  return safeGet<SavedItem[]>(KEYS.saved, []);
}

export function saveSavedItems(items: SavedItem[]): void {
  // Cap at 4 — compare limit
  const capped = items.slice(0, 4);
  safeSet(KEYS.saved, capped);
}

export function toggleSavedItem(item: ProductListing): SavedItem[] {
  const items = loadSavedItems();
  const fingerprint = (i: ProductListing) => `${i.store}|${i.title}|${i.price}`;
  const fp = fingerprint(item);
  const existing = items.find((i) => fingerprint(i) === fp);
  if (existing) {
    const next = items.filter((i) => fingerprint(i) !== fp);
    saveSavedItems(next);
    return next;
  }
  if (items.length >= 4) return items; // reject silently
  const saved: SavedItem = {
    ...item,
    savedId: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    savedAt: Date.now(),
  };
  const next = [saved, ...items];
  saveSavedItems(next);
  return next;
}

export function removeSavedItem(savedId: string): SavedItem[] {
  const next = loadSavedItems().filter((i) => i.savedId !== savedId);
  saveSavedItems(next);
  return next;
}

export function clearSavedItems(): void {
  saveSavedItems([]);
}

export function isItemSaved(item: ProductListing, saved: SavedItem[]): boolean {
  const fingerprint = (i: ProductListing) => `${i.store}|${i.title}|${i.price}`;
  const fp = fingerprint(item);
  return saved.some((i) => fingerprint(i) === fp);
}

// ---- Preferences ----
const DEFAULT_PREFS: UserPreferences = {
  defaultStores: ["Jumia Ghana", "Jiji Ghana"],
  defaultCondition: "all",
  defaultSort: "store",
  preferredRegion: "Greater Accra",
};

export function loadPreferences(): UserPreferences {
  return safeGet<UserPreferences>(KEYS.prefs, DEFAULT_PREFS);
}

export function savePreferences(prefs: UserPreferences): void {
  safeSet(KEYS.prefs, prefs);
}

// ---- Usage (mock window quota) ----
export function loadUsage(): QuotaUsage {
  // Pure mock — in production this is fetched from /api/usage
  // We simulate "used this minute" by stamping requests in localStorage.
  if (typeof window === "undefined") {
    return {
      chatRequests: { used: 0, limit: 15 },
      liveSearches: { used: 0, limit: 5 },
    };
  }
  const now = Date.now();
  const minuteAgo = now - 60_000;
  const chat = safeGet<number[]>(`gpc_chat_reqs`, []).filter((t) => t > minuteAgo);
  const live = safeGet<number[]>(`gpc_live_reqs`, []).filter((t) => t > minuteAgo);
  return {
    chatRequests: { used: chat.length, limit: 15 },
    liveSearches: { used: live.length, limit: 5 },
  };
}

export function recordUsage(kind: "chat" | "live"): void {
  if (typeof window === "undefined") return;
  const key = kind === "chat" ? `gpc_chat_reqs` : `gpc_live_reqs`;
  const now = Date.now();
  const minuteAgo = now - 60_000;
  const items = safeGet<number[]>(key, []).filter((t) => t > minuteAgo);
  items.push(now);
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent("gpc:storage", { detail: { key } }));
  } catch {
    // ignore
  }
}

// ---- Auth (mock) ----
export interface MockUser {
  email: string;
  tier: "guest" | "signed-in";
}

export function loadUser(): MockUser {
  return safeGet<MockUser>(KEYS.user, { email: "Guest", tier: "guest" });
}

export function saveUser(user: MockUser): void {
  safeSet(KEYS.user, user);
}

export function signOut(): void {
  saveUser({ email: "Guest", tier: "guest" });
}

// ---- Storage event subscription ----
export function onStorageChange(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => cb();
  window.addEventListener("gpc:storage", handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener("gpc:storage", handler);
    window.removeEventListener("storage", handler);
  };
}
