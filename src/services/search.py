"""
Multi-store search service for Ghanaian e-commerce.
Uses asynchronous parallel fetching (httpx + asyncio) across Jiji Ghana, Jumia Ghana, and Amazon.
"""

import asyncio
import concurrent.futures
import hashlib
import json
import os
import re
import sqlite3
import statistics
import time
import urllib.parse
from typing import Any, Dict, List, Optional
from dotenv import load_dotenv
import httpx

load_dotenv()

CACHE_DB_PATH = os.getenv(
    "SEARCH_CACHE_DB",
    os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "resources", "search_cache.db")),
)
CACHE_TTL_SECONDS = 12 * 3600  # 12-hour cache


def _init_cache_db():
    os.makedirs(os.path.dirname(CACHE_DB_PATH), exist_ok=True)
    with sqlite3.connect(CACHE_DB_PATH) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS search_cache (
                query_hash TEXT PRIMARY KEY,
                query TEXT,
                results_json TEXT,
                created_at REAL
            )
        """)


def _get_cached_results(query: str) -> Optional[List[Dict[str, Any]]]:
    try:
        _init_cache_db()
        q_hash = hashlib.sha256(query.strip().lower().encode("utf-8")).hexdigest()
        now = time.time()
        with sqlite3.connect(CACHE_DB_PATH) as conn:
            row = conn.execute(
                "SELECT results_json, created_at FROM search_cache WHERE query_hash = ?",
                (q_hash,),
            ).fetchone()
            if row:
                results_json, created_at = row
                if (now - created_at) < CACHE_TTL_SECONDS:
                    return json.loads(results_json)
    except Exception:
        pass
    return None


def _save_cached_results(query: str, results: List[Dict[str, Any]]):
    try:
        _init_cache_db()
        q_hash = hashlib.sha256(query.strip().lower().encode("utf-8")).hexdigest()
        now = time.time()
        with sqlite3.connect(CACHE_DB_PATH) as conn:
            conn.execute(
                "INSERT OR REPLACE INTO search_cache (query_hash, query, results_json, created_at) VALUES (?, ?, ?, ?)",
                (q_hash, query.strip().lower(), json.dumps(results[:15]), now),
            )
    except Exception:
        pass


def _clean_product_query(raw_query: str) -> str:
    """Extract clean product keywords by removing conversational noise and store references."""
    clean = re.sub(
        r'(?i)\b(find|search|look for|compare|prices?|for|across|on|in|cheap|cheapest|best|deal|deals|ghana|store|stores|jumia|jiji|amazon)\b',
        ' ',
        raw_query,
    )
    clean = ' '.join(clean.split()).strip()
    return clean if len(clean) >= 2 else raw_query.strip()


DEVICE_CATEGORIES = {
    "phones_tablets",
    "computers_laptops",
    "gaming_consoles",
    "tv_audio",
    "home_appliances",
}

ACCESSORY_WORDS = {
    "case", "cases", "cover", "covers", "glass", "screen protector", "tempered glass",
    "charger", "chargers", "charging", "cable", "cables", "stand", "stands", "cooling",
    "cooler", "fan", "fans", "dock", "docking", "station", "skin", "skins", "pouch",
    "pouches", "strap", "straps", "band", "bands", "sleeve", "sleeves", "sticker",
    "stickers", "shell", "shells", "silicone", "holder", "mount", "adapter", "adapters",
    "converter", "battery case", "replacement battery", "grip", "grips", "controller",
    "gamepad", "joystick", "headset", "earphone", "earphones", "earbuds", "remote",
    "hdmi", "bag", "backpack", "screen replacement", "lcd", "housing", "camera lens",
}


def is_user_requesting_accessory(query: str) -> bool:
    """Check if user explicitly queried for an accessory."""
    q_lower = query.lower()
    return any(re.search(r"\b" + re.escape(w) + r"\b", q_lower) for w in ACCESSORY_WORDS)


GAME_PUBLISHERS = {
    "warner bros", "deep silver", "ea sports", "ubisoft", "activision",
    "rockstar", "capcom", "konami", "bandai namco", "2k games", "bethesda",
}


def is_accessory_listing(
    title: str,
    query: str,
    category: str = "general",
    exclude_accessories: bool = True,
) -> bool:
    """Exclude accessories and standalone games only for device/electronics categories."""
    if not exclude_accessories or category not in DEVICE_CATEGORIES or is_user_requesting_accessory(query):
        return False
    t_lower = title.lower()
    pattern = r"\b(" + "|".join(re.escape(w) for w in ACCESSORY_WORDS) + r")\b"
    if re.search(pattern, t_lower):
        return True

    # Exclude standalone game/publisher listings while keeping console bundles (e.g. "PS5 Pro With Games")
    if any(pub in t_lower for pub in GAME_PUBLISHERS) and "console" not in t_lower:
        return True
    if re.search(r"\bgames?\b", t_lower) and not re.search(
        r"\b(with games|loaded|installed|console|pro|slim|digital)\b", t_lower
    ):
        return True

    return False


def extract_numeric_price(price_str: Any) -> Optional[float]:
    """Parse numeric price from formatted text."""
    if not price_str or "contact" in str(price_str).lower() or "check" in str(price_str).lower():
        return None
    cleaned = re.sub(r"(?i)GH[₵S]|GHS|₵|\$", "", str(price_str)).strip()
    match = re.search(r"[\d][\d\s,\.]*", cleaned)
    if not match:
        return None
    try:
        return float(match.group(0).replace(" ", "").replace(",", ""))
    except ValueError:
        return None


def apply_anomaly_and_accessory_filtering(
    listings: List[Dict[str, Any]],
    query: str,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    category: str = "general",
    exclude_accessories: bool = True,
) -> List[Dict[str, Any]]:
    """Filter out accessories, enforce optional price bounds, and flag price anomalies >60% below median."""
    filtered: List[Dict[str, Any]] = []
    for item in listings:
        title = item.get("title", "")
        if is_accessory_listing(title, query, category=category, exclude_accessories=exclude_accessories):
            print(f"[Accessory Filter] Excluded: '{title}' for query: '{query}'")
            continue

        if min_price is not None or max_price is not None:
            num_price = extract_numeric_price(item.get("price"))
            if num_price is not None:
                if min_price is not None and num_price < min_price:
                    continue
                if max_price is not None and num_price > max_price:
                    continue

        filtered.append(item)

    # Flag price anomalies >60% below median price
    valid_prices = [extract_numeric_price(it.get("price")) for it in filtered]
    valid_prices = [p for p in valid_prices if p is not None and p > 0]

    if len(valid_prices) >= 2:
        median_price = statistics.median(valid_prices)
        threshold = median_price * 0.40  # more than 60% below median

        for item in filtered:
            num_price = extract_numeric_price(item.get("price"))
            if num_price is not None and num_price < threshold:
                drop_pct = round(((median_price - num_price) / median_price) * 100)
                item["is_anomaly"] = True
                item["anomaly_warning"] = (
                    f"Price ({item['price']}) is {drop_pct}% below market median "
                    f"(~GH₵ {median_price:,.0f}). Verify condition with seller and avoid advance payment."
                )
            else:
                item["is_anomaly"] = False
    else:
        for item in filtered:
            item["is_anomaly"] = False

    return filtered


async def _async_get_jiji_listings(
    client: httpx.AsyncClient,
    product_name: str,
    limit: int = 2,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    category: str = "general",
    exclude_accessories: bool = True,
) -> List[Dict[str, Any]]:
    """Query Jiji Ghana's public catalog API asynchronously with rich metadata and accessory filtering."""
    url = f"https://jiji.com.gh/api_web/v1/listing?query={urllib.parse.quote(product_name)}&page=1"
    if min_price is not None:
        url += f"&price_min={int(min_price)}"
    if max_price is not None:
        url += f"&price_max={int(max_price)}"
    items = []
    try:
        resp = await client.get(url, timeout=5.0)
        if resp.status_code == 200:
            data = resp.json()
            adverts = data.get("adverts_list", {}).get("adverts", [])
            for ad in adverts:
                title = ad.get("title", "").strip()[:65]
                if is_accessory_listing(title, product_name, category=category, exclude_accessories=exclude_accessories):
                    continue

                price = ad.get("price_title") or "Contact for price"
                clean_url = "https://jiji.com.gh" + ad.get("url", "").split("?")[0]
                region = ad.get("region_name", "Ghana")
                parent_region = ad.get("region_parent_name", "")
                location = f"{region}, {parent_region}" if parent_region and parent_region != region else region

                condition = "Used"
                for attr in ad.get("attrs", []):
                    if attr.get("name") == "Condition":
                        condition = attr.get("value", "Used")
                        break

                image_url = ad.get("image_obj", {}).get("url")
                if not image_url and ad.get("images"):
                    image_url = ad.get("images")[0].get("url")

                items.append({
                    "store": "Jiji Ghana",
                    "title": title,
                    "price": price,
                    "condition": condition,
                    "location": location,
                    "image": image_url,
                    "link": clean_url,
                    "notes": f"{region} - Verified listing"[:50],
                })
                if len(items) >= limit:
                    break
        else:
            print(f"[Jiji API Warning] HTTP {resp.status_code}")
    except Exception as e:
        print(f"[Jiji API Error] Gracefully handling: {e}")
    return items


STORE_REGISTRY: Dict[str, Dict[str, Any]] = {
    "Jumia Ghana": {
        "domain": "jumia.com.gh",
        "location": "Nationwide Delivery",
        "require_html": True,
    },
    "Melcom": {
        "domain": "melcom.com",
        "location": "Accra / Kumasi / Nationwide",
    },
    "Telefonika": {
        "domain": "telefonika.com",
        "location": "Accra / Kumasi",
    },
    "CompuGhana": {
        "domain": "compughana.com",
        "location": "Accra / Kumasi",
    },
    "Franko Trading": {
        "domain": "frankotrading.com",
        "location": "Accra / Kumasi / Nationwide",
    },
    "Electroland": {
        "domain": "electrolandghana.com",
        "location": "Accra / Nationwide",
    },
    "Ishtari": {
        "domain": "ishtari.com.gh",
        "location": "Accra / Nationwide",
    },
    "Shopbeta": {
        "domain": "shopbeta.com.gh",
        "location": "Accra / Nationwide",
    },
}

CATEGORY_SERPER_STORES: Dict[str, List[str]] = {
    "phones_tablets": ["Telefonika", "Franko Trading", "CompuGhana", "Jumia Ghana"],
    "computers_laptops": ["CompuGhana", "Franko Trading", "Melcom", "Jumia Ghana"],
    "gaming_consoles": ["CompuGhana", "Jumia Ghana", "Telefonika"],
    "home_appliances": ["Electroland", "Melcom", "Franko Trading", "Jumia Ghana"],
    "tv_audio": ["Electroland", "Melcom", "CompuGhana", "Jumia Ghana"],
    "household_furniture": ["Melcom", "Ishtari", "Jumia Ghana"],
    "fashion_beauty": ["Jumia Ghana", "Ishtari", "Shopbeta"],
    "groceries": ["Melcom", "Jumia Ghana"],
    "general": ["Jumia Ghana", "Melcom", "Ishtari", "Shopbeta"],
}


def _normalize_url(url: str) -> str:
    return url.split("?")[0].rstrip("/").lower()


def _identify_store_from_url(url: str, candidate_stores: List[str]) -> Optional[str]:
    lower_url = url.lower()
    for name in candidate_stores:
        domain = STORE_REGISTRY[name]["domain"]
        if domain in lower_url:
            return name
    return None


async def _fetch_page_price(client: httpx.AsyncClient, item: Dict[str, Any]) -> None:
    """Fetch a direct product URL to extract JSON-LD or HTML price when Serper omitted it."""
    url = item.get("link", "")
    if not url or "google.com/goto" in url or item.get("price") != "Check store":
        return
    try:
        resp = await client.get(url, timeout=4.0)
        if resp.status_code != 200:
            return
        html = resp.text

        # 1. Check Schema.org JSON-LD price + currency
        ld_match = re.search(
            r'"priceCurrency"\s*:\s*"([A-Z]{3})"\s*,\s*"price"\s*:\s*"?([\d.,]+)"?',
            html,
        )
        if not ld_match:
            ld_match = re.search(
                r'"price"\s*:\s*"?([\d.,]+)"?\s*,\s*"priceCurrency"\s*:\s*"([A-Z]{3})"',
                html,
            )
            if ld_match:
                val, curr = ld_match.group(1), ld_match.group(2)
            else:
                val, curr = None, None
        else:
            curr, val = ld_match.group(1), ld_match.group(2)

        if val and curr:
            val = val.rstrip(",.")
            if curr == "USD":
                item["price"] = f"${val}"
                return
            if curr == "GHS":
                item["price"] = f"GH₵ {val}"
                return

        # 2. Fallback to visible GH₵ price on Ghanaian retail pages
        ghs_match = re.search(r'(?:GH[₵S]|GHS)\s*[\d,]+(?:\.\d{2})?', html)
        if ghs_match:
            item["price"] = ghs_match.group(0).strip()
    except Exception:
        pass


async def _async_get_batched_serper_listings(
    client: httpx.AsyncClient,
    product_name: str,
    api_key: str,
    category: str = "general",
    limit: int = 5,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    exclude_accessories: bool = True,
) -> List[Dict[str, Any]]:
    """Query category-matched Ghanaian retail stores in a single batched Serper search + URL-matched images."""
    if not api_key:
        return []

    selected_stores = CATEGORY_SERPER_STORES.get(category, CATEGORY_SERPER_STORES["general"])
    site_clause = " OR ".join(f"site:{STORE_REGISTRY[s]['domain']}" for s in selected_stores)
    search_query = f"({site_clause}) {product_name}"
    img_query = f"({site_clause}) {product_name}"

    items: List[Dict[str, Any]] = []
    store_counts: Dict[str, int] = {s: 0 for s in selected_stores}

    try:
        web_task = client.post(
            "https://google.serper.dev/search",
            json={"q": search_query, "gl": "gh", "hl": "en", "num": 10},
            headers={"X-API-KEY": api_key, "Content-Type": "application/json"},
            timeout=6.0,
        )
        img_task = client.post(
            "https://google.serper.dev/images",
            json={"q": img_query, "gl": "gh", "num": 10},
            headers={"X-API-KEY": api_key, "Content-Type": "application/json"},
            timeout=6.0,
        )
        web_resp, img_resp = await asyncio.gather(web_task, img_task, return_exceptions=True)

        # Option B: Match images strictly by normalized page URL (or exact normalized title for google.com/goto)
        image_by_url: Dict[str, str] = {}
        image_by_title: Dict[str, str] = {}
        if isinstance(img_resp, httpx.Response) and img_resp.status_code == 200:
            try:
                for im in img_resp.json().get("images", []):
                    page_link = im.get("link", "")
                    img_title = im.get("title", "").strip().lower()
                    img_url = im.get("imageUrl", "")
                    if page_link and img_url:
                        image_by_url.setdefault(_normalize_url(page_link), img_url)
                    if img_title and img_url:
                        image_by_title.setdefault(img_title[:45], img_url)
            except Exception:
                pass

        if isinstance(web_resp, httpx.Response) and web_resp.status_code == 200:
            data = web_resp.json()
            for it in data.get("organic", []):
                raw_link = it.get("link", "")
                displayed_link = it.get("displayedLink", "")
                if not raw_link.startswith("http"):
                    continue

                is_goto = "google.com/goto" in raw_link
                store_name = _identify_store_from_url(f"{raw_link} {displayed_link}", selected_stores)
                if not store_name:
                    continue
                if store_counts[store_name] >= 2:
                    continue

                store_cfg = STORE_REGISTRY[store_name]
                if not is_goto and store_cfg.get("require_html") and ".html" not in raw_link.split("?")[0]:
                    continue

                full_title = it.get("title", "").strip()
                t_lower = full_title.lower()
                if any(k in t_lower for k in ("prices & deals", "at best prices in ghana")):
                    continue

                title = full_title[:65]
                if is_accessory_listing(title, product_name, category=category, exclude_accessories=exclude_accessories):
                    continue

                raw_snippet = it.get("snippet", "")
                snippet = f"{raw_snippet} {full_title}"
                range_match = re.search(
                    r'((?:GH[₵S]|GHS|₵)\s*[\d\s,]+(?:\.\d{2})?)\s*[-–to]+\s*((?:GH[₵S]|GHS|₵)\s*[\d\s,]+(?:\.\d{2})?)',
                    snippet,
                    re.IGNORECASE,
                )
                if range_match:
                    p1 = range_match.group(1).strip()
                    p2 = range_match.group(2).strip()
                    p1 = f"GH₵ {p1.lstrip('₵').strip()}" if p1.startswith("₵") else p1
                    p2 = f"GH₵ {p2.lstrip('₵').strip()}" if p2.startswith("₵") else p2
                    price = f"{p1} – {p2}"
                else:
                    match = re.search(r'(?:GH[₵S]|GHS|₵)\s*[\d\s,]+(?:\.\d{2})?', snippet, re.IGNORECASE)
                    if match:
                        raw_price = match.group(0).strip()
                        price = f"GH₵ {raw_price.lstrip('₵').strip()}" if raw_price.startswith("₵") else raw_price
                    else:
                        price = it.get("price") or "Check store"

                if min_price is not None or max_price is not None:
                    num_price = extract_numeric_price(price)
                    if num_price is not None:
                        if min_price is not None and num_price < min_price:
                            continue
                        if max_price is not None and num_price > max_price:
                            continue

                image_url = image_by_url.get(_normalize_url(raw_link)) or image_by_title.get(t_lower[:45])

                items.append({
                    "store": store_name,
                    "title": title,
                    "price": price,
                    "condition": "Brand New",
                    "location": store_cfg["location"],
                    "image": image_url,
                    "link": raw_link,
                    "notes": raw_snippet.strip()[:60],
                })
                store_counts[store_name] += 1
                if len(items) >= limit:
                    break
        else:
            print(f"[Retail Search Warning] Serper returned unexpected response: {web_resp}")
    except Exception as e:
        print(f"[Retail Search Error] Gracefully handling: {e}")

    # Enrich missing prices in parallel directly from product pages (0 extra Serper credits)
    missing_price_tasks = [_fetch_page_price(client, it) for it in items if it.get("price") == "Check store"]
    if missing_price_tasks:
        await asyncio.gather(*missing_price_tasks, return_exceptions=True)

    # Fallback to direct Jumia catalog search if no retail product page matched
    if not items:
        items.append({
            "store": "Jumia Ghana",
            "title": f"{product_name} on Jumia Ghana",
            "price": "Check catalog",
            "condition": "Brand New",
            "location": "Nationwide Delivery",
            "image": None,
            "link": f"https://www.jumia.com.gh/catalog/?q={urllib.parse.quote(product_name)}",
            "notes": "Official store search link",
        })
    return items


async def _async_get_amazon_listings(
    client: httpx.AsyncClient,
    product_name: str,
    api_key: str,
    limit: int = 1,
    category: str = "general",
    exclude_accessories: bool = True,
) -> List[Dict[str, Any]]:
    """Query Amazon listings via Google/Serper asynchronously if requested."""
    if not api_key:
        return []

    items = []
    try:
        resp = await client.post(
            "https://google.serper.dev/search",
            json={
                "q": f"site:amazon.com {product_name}",
                "gl": "us",
                "hl": "en",
                "num": 4,
            },
            headers={"X-API-KEY": api_key, "Content-Type": "application/json"},
            timeout=5.0,
        )
        if resp.status_code == 200:
            data = resp.json()
            for it in data.get("organic", []):
                title = it.get("title", "").strip()[:65]
                if is_accessory_listing(title, product_name, category=category, exclude_accessories=exclude_accessories):
                    continue
                snippet = f"{it.get('snippet', '')} {it.get('title', '')}"
                match_usd = re.search(r'\$\s*[\d,]+(?:\.\d{2})?', snippet)
                price = match_usd.group(0).strip() if match_usd else it.get("price") or "Check Amazon"
                items.append({
                    "store": "Amazon",
                    "title": title,
                    "price": price,
                    "condition": "Brand New",
                    "location": "Ships to Ghana",
                    "image": None,
                    "link": it.get("link", f"https://www.amazon.com/s?k={urllib.parse.quote(product_name)}"),
                    "notes": "International shipping to Ghana",
                })
                if len(items) >= limit:
                    break
    except Exception as e:
        print(f"[Amazon Search Error] Gracefully handling: {e}")
    return items


async def async_execute_search(
    raw_query: str,
    include_amazon: bool = False,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    sort_by: Optional[str] = None,
    category: str = "general",
    exclude_accessories: bool = True,
) -> List[Dict[str, Any]]:
    """Execute multi-store search asynchronously in parallel with graceful degradation."""
    product_name = _clean_product_query(raw_query)
    cache_key = f"{product_name}|{category}|{exclude_accessories}|{min_price}|{max_price}|{include_amazon}|{sort_by}"

    cached = _get_cached_results(cache_key)
    if cached is not None:
        return cached

    api_key = os.getenv("SERPER_API_KEY", "").strip()

    async with httpx.AsyncClient(
        headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"},
        follow_redirects=True,
    ) as client:
        # Build parallel tasks (Jiji free API + 1 category-routed batched Serper query)
        tasks = [
            _async_get_jiji_listings(
                client,
                product_name,
                limit=5,
                min_price=min_price,
                max_price=max_price,
                category=category,
                exclude_accessories=exclude_accessories,
            ),
            _async_get_batched_serper_listings(
                client,
                product_name,
                api_key,
                category=category,
                limit=5,
                min_price=min_price,
                max_price=max_price,
                exclude_accessories=exclude_accessories,
            ),
        ]
        if include_amazon or "amazon" in raw_query.lower():
            tasks.append(
                _async_get_amazon_listings(
                    client,
                    product_name,
                    api_key,
                    limit=5,
                    category=category,
                    exclude_accessories=exclude_accessories,
                )
            )

        # Run all store searches in parallel; return_exceptions=True ensures one failure never crashes others
        results = await asyncio.gather(*tasks, return_exceptions=True)

    combined: List[Dict[str, Any]] = []
    for r in results:
        if isinstance(r, list):
            combined.extend(r)
        elif isinstance(r, Exception):
            print(f"[Parallel Search Warning] Task encountered error: {r}")

    # Apply accessory filtering, price bounds, and anomaly detection across all stores
    combined = apply_anomaly_and_accessory_filtering(
        combined,
        product_name,
        min_price=min_price,
        max_price=max_price,
        category=category,
        exclude_accessories=exclude_accessories,
    )

    if sort_by in ("price_asc", "price_desc") and combined:
        reverse = (sort_by == "price_desc")
        priced = [it for it in combined if extract_numeric_price(it.get("price")) is not None]
        unpriced = [it for it in combined if extract_numeric_price(it.get("price")) is None]
        priced.sort(key=lambda it: extract_numeric_price(it.get("price")) or 0.0, reverse=reverse)
        combined = priced + unpriced

    if combined:
        _save_cached_results(cache_key, combined)

    return combined


def _run_coroutine_safely(coro):
    """Safely execute an async coroutine from synchronous code, even inside existing event loops."""
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro)

    # If called from a thread where an event loop is already active, dispatch to dedicated thread pool
    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
        return pool.submit(asyncio.run, coro).result()


def is_query_cached(raw_query: str) -> bool:
    """Check if a normalized query already has a valid 12-hour cache entry."""
    product_name = _clean_product_query(raw_query)
    return _get_cached_results(product_name) is not None

def execute_google_search(
    raw_query: str,
    include_amazon: bool = False,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    sort_by: Optional[str] = None,
    category: str = "general",
    exclude_accessories: bool = True,
) -> List[Dict[str, Any]]:
    """Synchronous entry point that runs async parallel search under the hood."""
    return _run_coroutine_safely(
        async_execute_search(
            raw_query,
            include_amazon=include_amazon,
            min_price=min_price,
            max_price=max_price,
            sort_by=sort_by,
            category=category,
            exclude_accessories=exclude_accessories,
        )
    )
