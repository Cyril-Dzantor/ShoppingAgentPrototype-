"use client";

import { useState } from "react";
import type { ProductListing, SavedItem } from "@/lib/types";
import { toggleSavedItem, isItemSaved } from "@/lib/store";
import {
  BookmarkIcon,
  BookmarkFilledIcon,
  ExternalIcon,
  MessageIcon,
  AlertTriangleIcon,
} from "./Icons";

interface ProductCardProps {
  item: ProductListing;
  saved: SavedItem[];
  onSavedChange: (next: SavedItem[]) => void;
  view: "grid" | "list";
}

function priceToNumber(price: string): number | null {
  // Extracts digits from prices like "GH₵ 8,500", "$499.00", "GH₵ 11,317"
  if (!price) return null;
  const cleaned = price.replace(/[^\d.]/g, "");
  if (!cleaned) return null;
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

export default function ProductCard({ item, saved, onSavedChange, view }: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  const isSaved = isItemSaved(item, saved);

  const conditionPillClass =
    item.condition === "Brand New"
      ? "pill--new"
      : item.condition === "Used" || item.condition === "Foreign Used"
      ? "pill--used"
      : "";

  const storePillClass =
    item.store === "Amazon" ? "pill--amazon" : "";

  const onToggleSave = () => {
    const next = toggleSavedItem(item);
    onSavedChange(next);
  };

  const showWhatsApp =
    item.store === "Jiji Ghana" && item.whatsapp_link && !item.is_anomaly;

  return (
    <article className={`product-card ${item.is_anomaly ? "is-anomaly" : ""}`}>
      <div className="product-card__media">
        {item.image && !imgError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.image}
            alt={item.title}
            onError={() => setImgError(true)}
            loading="lazy"
          />
        ) : (
          <div className="product-card__media-empty">No image available</div>
        )}
      </div>

      <div className="product-card__body">
        <div className="product-card__badges">
          <span className={`pill ${storePillClass}`}>{item.store}</span>
          <span className={`pill ${conditionPillClass}`}>{item.condition}</span>
        </div>

        <h4 className="product-card__title" title={item.title}>{item.title}</h4>

        <div className="product-card__price">{item.price}</div>

        <div className="product-card__meta">
          {item.location && <div>Location: {item.location}</div>}
          {item.notes && <div>{item.notes}</div>}
        </div>

        {item.is_anomaly && item.anomaly_warning && (
          <div className="product-card__anomaly" role="alert">
            <span className="product-card__anomaly-label">
              <AlertTriangleIcon size={11} style={{ verticalAlign: "-2px", marginRight: 4 }} />
              Price Alert
            </span>
            {item.anomaly_warning}
          </div>
        )}

        <div className="product-card__actions">
          <a
            href={item.link}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn--primary btn--sm"
          >
            <ExternalIcon size={12} />
            {item.store === "Jumia Ghana"
              ? "View on Jumia"
              : item.store === "Amazon"
              ? "View on Amazon"
              : "View on Jiji"}
          </a>

          {showWhatsApp && (
            <a
              href={item.whatsapp_link}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn--sm"
            >
              <MessageIcon size={12} />
              WhatsApp
            </a>
          )}

          <button
            type="button"
            className={`btn btn--sm ${isSaved ? "btn--saved" : "btn--ghost"}`}
            onClick={onToggleSave}
            aria-pressed={isSaved}
            title={saved.length >= 4 && !isSaved ? "Compare list is full (max 4)" : ""}
            disabled={saved.length >= 4 && !isSaved}
          >
            {isSaved ? (
              <>
                <BookmarkFilledIcon size={12} />
                Saved
              </>
            ) : (
              <>
                <BookmarkIcon size={12} />
                Save
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

export { priceToNumber };
