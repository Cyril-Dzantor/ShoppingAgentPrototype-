import type { ChatResponse, ProductListing } from "./types";

// Mock catalog — used by the /api/chat route to simulate real listings.
// Images are placeholder URLs that simulate CDN images.
// In production these come from src/search_service.py via Serper/SerpAPI.

const IMG = {
  ps5: "https://images.unsplash.com/photo-1606813757689-cf00d4feeec6?auto=format&fit=crop&w=400&q=70",
  tv: "https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=400&q=70",
  iphone: "https://images.unsplash.com/photo-1632661674596-df2d4cc5d9f3?auto=format&fit=crop&w=400&q=70",
  airfryer: "https://images.unsplash.com/photo-1585442487266-4e8e8e8e8e8e?auto=format&fit=crop&w=400&q=70",
  headphones: "https://images.unsplash.com/photo-1545127398-14699f92334b?auto=format&fit=crop&w=400&q=70",
  generic: "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=400&q=70",
};

interface MockQuery {
  match: RegExp;
  stores: ProductListing["store"][];
  listings: ProductListing[];
  verdict: string;
  disambiguation?: string[];
}

const MOCK_QUERIES: MockQuery[] = [
  {
    match: /ps5|playstation.*5/i,
    stores: ["Jumia Ghana", "Jiji Ghana"],
    listings: [
      {
        store: "Jumia Ghana",
        title: "Sony PlayStation 5 Slim Disc Edition — 1TB",
        price: "GH₵ 8,500",
        condition: "Brand New",
        location: "Nationwide Delivery",
        image: IMG.ps5,
        link: "https://www.jumia.com.gh/sony-playstation-5-slim-1tb.html",
        notes: "Official warranty · 7-day return · MoMo/Card checkout",
        is_anomaly: false,
      },
      {
        store: "Jumia Ghana",
        title: "Sony PlayStation 5 Slim Digital Edition",
        price: "GH₵ 7,650",
        condition: "Brand New",
        location: "Spintex, Greater Accra",
        image: IMG.ps5,
        link: "https://www.jumia.com.gh/ps5-slim-digital.html",
        notes: "Vendor: GameShop Ghana · Verified seller",
        is_anomaly: false,
      },
      {
        store: "Jiji Ghana",
        title: "PS5 Slim Disc — Used 3 months, with 2 controllers",
        price: "GH₵ 6,200",
        condition: "Used",
        location: "Madina, Greater Accra",
        image: IMG.ps5,
        link: "https://jiji.com.gh/ps5-slim-used-3-months.html",
        notes: "Inspect in person before payment",
        is_anomaly: false,
        whatsapp_link: "https://wa.me/233241234567?text=Hello%2C%20I%20am%20interested%20in%20your%20PS5%20Slim%20listing",
      },
      {
        store: "Jiji Ghana",
        title: "PlayStation 5 — Foreign Used, 2 controllers",
        price: "GH₵ 5,800",
        condition: "Foreign Used",
        location: "Kumasi, Ashanti",
        image: IMG.ps5,
        link: "https://jiji.com.gh/ps5-foreign-used.html",
        notes: "Available for inspection in Kumasi",
        is_anomaly: false,
        whatsapp_link: "https://wa.me/233276554321?text=Hello%2C%20about%20the%20PS5",
      },
      {
        store: "Jiji Ghana",
        title: "PS5 Console cheap urgent sale",
        price: "GH₵ 500",
        condition: "Used",
        location: "Kokomlemle, Greater Accra",
        image: IMG.ps5,
        link: "https://jiji.com.gh/ps5-scam-listing.html",
        notes: "Seller requesting advance mobile money",
        is_anomaly: true,
        anomaly_warning:
          "Price (GH₵ 500) is 94% below market median (~GH₵ 8,700). Verify condition with seller and avoid advance payment.",
      },
    ],
    verdict: `### Buying verdict — PS5 Slim in Ghana

**Lowest authentic price:** GH₵ 5,800 (Jiji, foreign used, Kumasi) — inspection required before payment.

**Jumia Ghana (GH₵ 7,650 – GH₵ 8,500) — best for peace of mind.** Brand new units with official warranty, 7-day return window, MoMo/Card checkout and nationwide delivery. Pay the ~GH₵ 1,000 premium if you cannot inspect a used unit in person.

**Jiji Ghana (GH₵ 5,800 – GH₵ 6,200) — best price, requires inspection.** Pre-owned and foreign-used units from peer sellers. Always inspect in person at the seller's location and never send mobile money in advance. Use the WhatsApp deep link to negotiate the meeting.

**Price alert flagged.** One Jiji listing at GH₵ 500 is 94% below market median — classic advance-payment scam pattern. Hidden behind the "Hide flagged price anomalies" toggle if you prefer; surfaced here for transparency.

**Recommendation.** If you are in Accra: pick the GH₵ 6,200 Jiji listing in Madina, inspect the controllers and disc drive, then pay in person. If you are outside Accra or want warranty: buy the Jumia Digital Edition at GH₵ 7,650.`,
  },
  {
    match: /\b4k.*smart.*tv|smart.*tv.*4k|43.?(inch)?\s*4k|43.*smart/i,
    stores: ["Jumia Ghana", "Jiji Ghana"],
    listings: [
      {
        store: "Jumia Ghana",
        title: "Hisense 43-inch 4K UHD Smart TV (Android TV)",
        price: "GH₵ 3,420",
        condition: "Brand New",
        location: "Nationwide Delivery",
        image: IMG.tv,
        link: "https://www.jumia.com.gh/hisense-43-4k-smart-tv.html",
        notes: "1-year official warranty · Free Accra installation",
        is_anomaly: false,
      },
      {
        store: "Jumia Ghana",
        title: "Samsung 43-inch Crystal UHD 4K Smart TV",
        price: "GH₵ 3,890",
        condition: "Brand New",
        location: "Spintex, Greater Accra",
        image: IMG.tv,
        link: "https://www.jumia.com.gh/samsung-43-crystal-uhd.html",
        notes: "Vendor: Electroland Ghana · Verified",
        is_anomaly: false,
      },
      {
        store: "Jiji Ghana",
        title: "Used Samsung 43-inch 4K Smart TV — 8 months old",
        price: "GH₵ 2,400",
        condition: "Used",
        location: "Tema, Greater Accra",
        image: IMG.tv,
        link: "https://jiji.com.gh/samsung-43-4k-used.html",
        notes: "Original receipt available",
        is_anomaly: false,
        whatsapp_link: "https://wa.me/233205551212?text=Hi%2C%20is%20the%2043%20inch%204K%20still%20available%3F",
      },
      {
        store: "Jiji Ghana",
        title: "Generic 43 Smart LED (not 4K, 1080p)",
        price: "GH₵ 950",
        condition: "Brand New",
        location: "Accra Central",
        image: IMG.tv,
        link: "https://jiji.com.gh/43-generic.html",
        notes: "Listed as 4K but spec sheet is 1080p",
        is_anomaly: false,
      },
    ],
    verdict: `### Buying verdict — 43-inch 4K Smart TV under GH₵ 4,000

**Lowest authentic 4K price:** GH₵ 2,400 (Jiji, used Samsung, Tema) — verify the panel for burn-in before payment.

**Jumia Ghana (GH₵ 3,420 – GH₵ 3,890) — within budget, with warranty.** Both Hisense and Samsung options are brand new under GH₵ 4,000 with the official 1-year warranty and 7-day return. The Hisense is the cheapest authentic 4K option.

**Jiji Ghana.** The used Samsung at GH₵ 2,400 is a genuine deal — request the original receipt and inspect the panel in person. The GH₵ 950 listing is a 1080p TV mislabelled as 4K: not a scam in the price-anomaly sense, but factually wrong on spec. Confirm the resolution on the back sticker before buying.

**Recommendation.** For new under budget: Hisense at GH₵ 3,420 from Jumia. For the best price: inspect the used Samsung at GH₵ 2,400 in Tema.`,
  },
  {
    match: /iphone.*13|iphone 13/i,
    stores: ["Jumia Ghana", "Jiji Ghana", "Amazon"],
    listings: [
      {
        store: "Jumia Ghana",
        title: "Apple iPhone 13 128GB — Brand New (Midnight)",
        price: "GH₵ 6,499",
        condition: "Brand New",
        location: "Nationwide Delivery",
        image: IMG.iphone,
        link: "https://www.jumia.com.gh/iphone-13-128gb-new.html",
        notes: "Official Apple warranty · Sealed box",
        is_anomaly: false,
      },
      {
        store: "Jiji Ghana",
        title: "iPhone 13 128GB — UK Used, battery 92%",
        price: "GH₵ 4,150",
        condition: "Foreign Used",
        location: "Osu, Greater Accra",
        image: IMG.iphone,
        link: "https://jiji.com.gh/iphone-13-uk-used.html",
        notes: "Battery health verified · Face ID working",
        is_anomaly: false,
        whatsapp_link: "https://wa.me/233244445555?text=Hello%2C%20interested%20in%20the%20iPhone%2013%20128GB",
      },
      {
        store: "Jiji Ghana",
        title: "iPhone 13 256GB — Used, excellent condition",
        price: "GH₵ 4,700",
        condition: "Used",
        location: "Kumasi, Ashanti",
        image: IMG.iphone,
        link: "https://jiji.com.gh/iphone-13-256gb.html",
        notes: "Original box and charger included",
        is_anomaly: false,
        whatsapp_link: "https://wa.me/233276667777?text=Hi%2C%20about%20the%20iPhone%2013%20256GB",
      },
      {
        store: "Amazon",
        title: "Apple iPhone 13 128GB (Renewed Premium)",
        price: "$499.00",
        condition: "Foreign Used",
        location: "Ships to Ghana",
        image: IMG.iphone,
        link: "https://www.amazon.com/Apple-iPhone-13-128GB-Renewed/dp/B0BX7T3Q5H",
        notes: "International shipping · Customs duties apply",
        is_anomaly: false,
      },
      {
        store: "Jiji Ghana",
        title: "iPhone 13 Pro Max 256GB",
        price: "GH₵ 3,200",
        condition: "Used",
        location: "Adenta, Greater Accra",
        image: IMG.iphone,
        link: "https://jiji.com.gh/iphone-13-pro-max.html",
        notes: "Seller wants 50% MoMo deposit",
        is_anomaly: true,
        anomaly_warning:
          "Price (GH₵ 3,200) is 62% below market median (~GH₵ 8,500). Pro Max units do not legitimately sell this low — likely iCloud-locked, refurbished, or advance-payment scam. Insist on physical inspection.",
      },
    ],
    verdict: `### Buying verdict — iPhone 13 128GB in Ghana

**Lowest authentic price.** Amazon Renewed at $499 (≈ GH₵ 7,500 incl. shipping & duties) — only worth it if you want a U.S. unit and can wait 2–3 weeks.

**Jumia Ghana (GH₵ 6,499) — sealed, warranted.** Best for buyers who want a brand-new, factory-sealed iPhone 13 with official Apple warranty, MoMo/Card checkout, and 7-day return window.

**Jiji Ghana (GH₵ 4,150 – GH₵ 4,700) — best price, requires inspection.** UK-used 128GB at GH₵ 4,150 is a fair deal if battery health (claimed 92%) and Face ID check out. Always meet at a public place in Osu and test the unit before payment.

**Price alert flagged.** The Jiji listing for an iPhone 13 Pro Max at GH₵ 3,200 is 62% below the market median — Pro Max models don't drop this low. The seller requesting a 50% MoMo deposit is a strong scam indicator.

**Recommendation.** For a brand-new device: Jumia at GH₵ 6,499. For value: inspect the UK-used unit in Osu at GH₵ 4,150.`,
  },
  {
    match: /air\s?fryer/i,
    stores: ["Jumia Ghana", "Jiji Ghana"],
    listings: [
      {
        store: "Jumia Ghana",
        title: "Binatone 5L Digital Air Fryer — Black",
        price: "GH₵ 850",
        condition: "Brand New",
        location: "Nationwide Delivery",
        image: IMG.airfryer,
        link: "https://www.jumia.com.gh/binatone-5l-air-fryer.html",
        notes: "1-year warranty · Free delivery in Accra",
        is_anomaly: false,
      },
      {
        store: "Jumia Ghana",
        title: "Philips HD9252 4.1L Air Fryer",
        price: "GH₵ 1,180",
        condition: "Brand New",
        location: "Spintex, Greater Accra",
        image: IMG.airfryer,
        link: "https://www.jumia.com.gh/philips-hd9252.html",
        notes: "Original Philips · 2-year warranty",
        is_anomaly: false,
      },
      {
        store: "Jiji Ghana",
        title: "Used Air Fryer 5L — 6 months old",
        price: "GH₵ 480",
        condition: "Used",
        location: "East Legon, Greater Accra",
        image: IMG.airfryer,
        link: "https://jiji.com.gh/air-fryer-5l-used.html",
        notes: "Moving abroad sale",
        is_anomaly: false,
        whatsapp_link: "https://wa.me/233241119999?text=Hi%2C%20interested%20in%20the%20air%20fryer",
      },
    ],
    verdict: `### Buying verdict — Air fryers under GH₵ 1,200

**Lowest authentic price:** GH₵ 480 (Jiji, used, East Legon).

**Jumia Ghana.** Two brand-new options well under budget: Binatone 5L at GH₵ 850 (best value for capacity) and Philips 4.1L at GH₵ 1,180 (premium build, 2-year warranty).

**Jiji Ghana.** The used 5L at GH₵ 480 in East Legon is genuine value if the heating element is intact. Bring a raw yam to test at inspection.

**Recommendation.** Binatone at GH₵ 850 — brand new with warranty, large enough for a family of four, and well below your budget.`,
  },
  {
    match: /noise.?cancelling|headphones?|anc\b/i,
    stores: ["Jumia Ghana", "Amazon"],
    listings: [
      {
        store: "Jumia Ghana",
        title: "Sony WH-1000XM4 Wireless Noise-Cancelling Headphones",
        price: "GH₵ 2,950",
        condition: "Brand New",
        location: "Nationwide Delivery",
        image: IMG.headphones,
        link: "https://www.jumia.com.gh/sony-wh-1000xm4.html",
        notes: "Official warranty · Sealed packaging",
        is_anomaly: false,
      },
      {
        store: "Amazon",
        title: "Sony WH-1000XM5 — The Best of Sony (Latest Model)",
        price: "$329.00",
        condition: "Brand New",
        location: "Ships to Ghana",
        image: IMG.headphones,
        link: "https://www.amazon.com/Sony-WH-1000XM5-Canceling-Headphones/dp/B09XS7JWHH",
        notes: "International shipping · Customs duties apply",
        is_anomaly: false,
      },
      {
        store: "Amazon",
        title: "Bose QuietComfort Ultra — Renewed",
        price: "$279.00",
        condition: "Foreign Used",
        location: "Ships to Ghana",
        image: IMG.headphones,
        link: "https://www.amazon.com/Bose-QC-Ultra-Renewed/dp/B0DUMMY",
        notes: "Amazon Renewed · 90-day warranty",
        is_anomaly: false,
      },
    ],
    verdict: `### Buying verdict — Noise-cancelling headphones on Amazon

**Best Amazon deal:** Sony WH-1000XM5 at $329 — newer generation, ships to Ghana, full international warranty.

**Jumia Ghana alternative.** Sony WH-1000XM4 at GH₵ 2,950 (about $230 equivalent) — cheaper than Amazon, no shipping wait, but the older generation. Available with local warranty.

**For value.** Bose QuietComfort Ultra Renewed at $279 — 90-day Amazon Renewed warranty, ships in ~2 weeks.

**Recommendation.** For best ANC: Sony WH-1000XM5 at $329. For local availability: WH-1000XM4 at GH₵ 2,950 on Jumia.`,
  },
];

// Generic fallback for unknown queries
function fallbackResponse(query: string, includeAmazon: boolean): ChatResponse {
  const stores: ProductListing["store"][] = includeAmazon
    ? ["Jumia Ghana", "Jiji Ghana", "Amazon"]
    : ["Jumia Ghana", "Jiji Ghana"];
  const listings: ProductListing[] = [
    {
      store: "Jumia Ghana",
      title: `${query} — Brand New Listing`,
      price: "GH₵ 1,250",
      condition: "Brand New",
      location: "Nationwide Delivery",
      image: IMG.generic,
      link: "https://www.jumia.com.gh/search?q=" + encodeURIComponent(query),
      notes: "Official warranty · 7-day return",
      is_anomaly: false,
    },
    {
      store: "Jiji Ghana",
      title: `${query} — Used, good condition`,
      price: "GH₵ 780",
      condition: "Used",
      location: "Spintex, Greater Accra",
      image: IMG.generic,
      link: "https://jiji.com.gh/search?q=" + encodeURIComponent(query),
      notes: "Inspect in person before payment",
      is_anomaly: false,
      whatsapp_link: "https://wa.me/233241234567?text=Hi%2C%20about%20your%20listing",
    },
  ];

  const finalListings = includeAmazon
    ? [
        ...listings,
        {
          store: "Amazon" as const,
          title: `${query} — International`,
          price: "$89.00",
          condition: "Brand New",
          location: "Ships to Ghana",
          image: IMG.generic,
          link: "https://www.amazon.com/s?k=" + encodeURIComponent(query),
          notes: "International shipping · Customs duties apply",
          is_anomaly: false,
        },
      ]
    : listings.filter((l) => stores.includes(l.store));

  return {
    content: `### Buying verdict — ${query}

I could not match your query to a known product catalog. Showing representative listings from ${stores.join(", ")}.

**Lowest authentic price:** GH₵ 780 (Jiji, used).

**Jumia Ghana (GH₵ 1,250).** Brand new with warranty and MoMo/Card checkout.

**Jiji Ghana (GH₵ 780).** Pre-owned, lower price, requires inspection before payment.

**Recommendation.** Refine your query with a brand, model, or capacity (e.g. "iPhone 13 128GB" or "Hisense 43-inch 4K TV") for accurate, product-specific results.`,
    listings: finalListings,
  };
}

export function findMockResponse(query: string, includeAmazon: boolean): ChatResponse {
  // iPhone 13 storage disambiguation when not specified
  if (/iphone.*13(?!.*\d{3,}gb)/i.test(query) && !/128|256|512/.test(query)) {
    const base = MOCK_QUERIES.find((q) => q.match.test(query));
    if (base) {
      return {
        ...buildResponse(base, includeAmazon),
        disambiguation_options: [
          "iPhone 13 128GB",
          "iPhone 13 256GB",
          "iPhone 13 mini 128GB",
          "iPhone 13 Pro 256GB",
        ],
      };
    }
  }

  for (const q of MOCK_QUERIES) {
    if (q.match.test(query)) {
      return buildResponse(q, includeAmazon);
    }
  }
  return fallbackResponse(query, includeAmazon);
}

function buildResponse(q: MockQuery, includeAmazon: boolean): ChatResponse {
  let listings = q.listings;
  if (!includeAmazon) {
    listings = listings.filter((l) => l.store !== "Amazon");
  }
  return {
    content: q.verdict,
    listings,
  };
}

// List of query strings for the empty-state chips
export const SAMPLE_PROMPTS = [
  "Compare prices for PS5 Slim across Jumia and Jiji",
  "Find a 43-inch 4K Smart TV under GH₵ 4,000",
  "Look for iPhone 13 128GB prices across stores",
  "Search for quality air fryers under GH₵ 1,200",
  "Best-rated noise-cancelling headphones on Amazon",
];
