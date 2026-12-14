// Product Listing Object — matches src/search_service.py payload
export interface ProductListing {
  store: "Jumia Ghana" | "Jiji Ghana" | "Amazon";
  title: string;
  price: string;              // "GH₵ 8,500", "$499.00", "Check catalog"
  condition: string;          // "Brand New", "Used", "Foreign Used"
  location: string;           // "Spintex, Greater Accra", "Nationwide Delivery"
  image: string | null;
  link: string;
  notes: string;
  is_anomaly: boolean;
  anomaly_warning?: string;
  whatsapp_link?: string;
}

// Chat Turn Response — matches chat() in src/agent.py
export interface ChatResponse {
  content: string;                    // Markdown comparative buying verdict
  listings: ProductListing[];
  unavailable_stores?: string[];
  cached?: boolean;
  disambiguation_options?: string[];
}

// Rate Limit Error (HTTP 429) — matches RateLimiter in src/rate_limiter.py
export interface RateLimitError {
  detail: string;
  retry_after: number;  // seconds
  scope: "ip" | "user";
}

// Conversation turn stored client-side
export interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;           // user query text or assistant verdict markdown
  listings?: ProductListing[];
  unavailable_stores?: string[];
  cached?: boolean;
  disambiguation_options?: string[];
  createdAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  turns: ChatTurn[];
  storeTags: string[];
  listingCount: number;
  lowestPrice?: string;
  createdAt: number;
  updatedAt: number;
}

// Saved comparison items (shortlist)
export interface SavedItem extends ProductListing {
  savedId: string;
  savedAt: number;
}

// Settings
export interface UserPreferences {
  defaultStores: ("Jumia Ghana" | "Jiji Ghana" | "Amazon")[];
  defaultCondition: "all" | "new" | "used";
  defaultSort: "store" | "asc" | "desc";
  preferredRegion: string;
}

export interface QuotaUsage {
  chatRequests: { used: number; limit: number };
  liveSearches: { used: number; limit: number };
}
