"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Header from "@/components/Header";
import { loadSavedItems, removeSavedItem, clearSavedItems, onStorageChange } from "@/lib/store";
import type { SavedItem } from "@/lib/types";
import { priceToNumber } from "@/components/ProductCard";
import { TrashIcon, ExternalIcon, MessageIcon } from "@/components/Icons";

const MAX_COMPARE = 4;

export default function ComparePage() {
  const [items, setItems] = useState<SavedItem[]>([]);

  useEffect(() => {
    const refresh = () => setItems(loadSavedItems());
    refresh();
    return onStorageChange(refresh);
  }, []);

  const onRemove = (savedId: string) => {
    setItems(removeSavedItem(savedId));
  };
  const onClear = () => {
    if (confirm("Remove all saved listings from the comparison?")) {
      clearSavedItems();
      setItems([]);
    }
  };

  // Lowest authentic price across items (only when comparable in a single currency)
  const pricedItems = items
    .filter((i) => !i.is_anomaly)
    .map((i) => ({
      item: i,
      num: priceToNumber(i.price),
      currency: detectCurrency(i.price),
    }))
    .filter((p): p is { item: SavedItem; num: number; currency: "USD" | "GHS" } =>
      p.num !== null && Number.isFinite(p.num) && p.num > 0,
    );

  const currencies = new Set(pricedItems.map((p) => p.currency));
  const lowestNum =
    pricedItems.length > 0 && currencies.size === 1
      ? Math.min(...pricedItems.map((p) => p.num))
      : Infinity;
  const lowestItemIds = new Set(
    Number.isFinite(lowestNum)
      ? pricedItems.filter((p) => p.num === lowestNum).map((p) => p.item.savedId)
      : [],
  );

  return (
    <div className="app-shell">
      <Header onToggleSidebar={() => {}} />
      <div className="app-body no-sidebar">
        <main className="canvas">
          <div className="canvas__scroll">
            <div className="page-shell">
              <div className="page-header">
                <h1 className="page-header__title">Saved &amp; Compare</h1>
                <span className="page-header__subtitle">
                  {items.length} of {MAX_COMPARE} items selected
                </span>
                {items.length > 0 && (
                  <div className="page-header__actions">
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={onClear}
                    >
                      <TrashIcon size={12} />
                      Clear all
                    </button>
                  </div>
                )}
              </div>

              {items.length === 0 ? (
                <div className="empty-block">
                  <h2 className="empty-block__title">No saved listings yet</h2>
                  <p className="empty-block__text">
                    Save products from your search results to compare them side by side
                    across stores, conditions, prices, and buyer protection terms.
                  </p>
                  <Link href="/" className="btn btn--primary">
                    Start searching
                  </Link>
                </div>
              ) : (
                <CompareMatrix
                  items={items}
                  lowestItemIds={lowestItemIds}
                  onRemove={onRemove}
                />
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function CompareMatrix({
  items,
  lowestItemIds,
  onRemove,
}: {
  items: SavedItem[];
  lowestItemIds: Set<string>;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="compare-matrix">
      <table className="compare-matrix__table">
        <thead>
          <tr>
            <th scope="col">&nbsp;</th>
            {items.map((it) => (
              <th key={it.savedId} scope="col">
                <div className="compare-matrix__col-head">
                  <div className="compare-matrix__col-head-img">
                    <CompareImage src={it.image} alt={it.title} />
                  </div>
                  <div className="compare-matrix__col-head-title" title={it.title}>
                    {it.title}
                  </div>
                  <button
                    type="button"
                    className="compare-matrix__col-head-remove"
                    onClick={() => onRemove(it.savedId)}
                  >
                    Remove
                  </button>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <Row label="Store">
            {items.map((it) => (
              <td key={it.savedId}>{it.store}</td>
            ))}
          </Row>

          <Row label="Price">
            {items.map((it) => (
              <td
                key={it.savedId}
                className={
                  lowestItemIds.has(it.savedId)
                    ? "compare-matrix__price-low"
                    : "compare-matrix__price"
                }
              >
                {it.price}
                {lowestItemIds.has(it.savedId) && (
                  <div style={{ fontSize: 10, color: "var(--ok-text)", marginTop: 4 }}>
                    Lowest authentic price
                  </div>
                )}
              </td>
            ))}
          </Row>

          <Row label="Condition">
            {items.map((it) => (
              <td key={it.savedId}>{it.condition || "—"}</td>
            ))}
          </Row>

          <Row label="Location &amp; Fulfillment">
            {items.map((it) => (
              <td key={it.savedId}>{it.location || "—"}</td>
            ))}
          </Row>

          {items.some((it) => Boolean(it.notes)) && (
            <Row label="Notes">
              {items.map((it) => (
                <td key={it.savedId}>{it.notes || "—"}</td>
              ))}
            </Row>
          )}

          <Row label="Buyer Protection &amp; Payment">
            {items.map((it) => (
              <td key={it.savedId}>{buyerProtection(it.store)}</td>
            ))}
          </Row>

          <Row label="Price Safety">
            {items.map((it) => (
              <td key={it.savedId}>
                {it.is_anomaly ? (
                  <span style={{ color: "var(--warn-text)", fontWeight: 600 }}>
                    Price Alert flagged
                    {it.anomaly_warning && (
                      <div style={{ fontSize: 11, fontWeight: 400, marginTop: 4 }}>
                        {it.anomaly_warning}
                      </div>
                    )}
                  </span>
                ) : (
                  <span style={{ color: "var(--ok-text)" }}>
                    Normal market range
                  </span>
                )}
              </td>
            ))}
          </Row>

          <Row label="Action">
            {items.map((it) => (
              <td key={it.savedId}>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <a
                    href={it.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn--primary btn--sm"
                  >
                    <ExternalIcon size={12} />
                    {`View on ${it.store}`}
                  </a>
                  {it.store === "Jiji Ghana" && it.whatsapp_link && (
                    <a
                      href={it.whatsapp_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn--sm"
                    >
                      <MessageIcon size={12} />
                      WhatsApp
                    </a>
                  )}
                </div>
              </td>
            ))}
          </Row>
        </tbody>
      </table>
    </div>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <tr>
      <th scope="row" className="compare-matrix__row-label">{label}</th>
      {children}
    </tr>
  );
}

function CompareImage({ src, alt }: { src: string | null; alt: string }) {
  const [imgError, setImgError] = useState(false);

  if (!src || imgError) {
    return <span className="product-card__media-empty">No image</span>;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} onError={() => setImgError(true)} loading="lazy" />
  );
}

function detectCurrency(price: string): "USD" | "GHS" {
  if (/\$|\bUSD\b/i.test(price)) return "USD";
  return "GHS";
}

function buyerProtection(store: SavedItem["store"]): string {
  if (store === "Jumia Ghana") {
    return "Official warranty · 7-day return · MoMo/Card checkout · Jumia Protect fulfilment.";
  }
  if (store === "Jiji Ghana") {
    return "Peer-to-peer. Inspect in person before payment. No platform escrow.";
  }
  if (store === "Amazon") {
    return "International warranty. Customs duties may apply on delivery to Ghana.";
  }
  return "Official local retailer · Check store warranty, return policy, and MoMo/Card checkout options.";
}
