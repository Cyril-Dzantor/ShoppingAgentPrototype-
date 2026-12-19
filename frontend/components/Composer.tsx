"use client";

import { useState, useRef, useEffect } from "react";
import { SendIcon } from "./Icons";

interface ComposerProps {
  onSubmit: (text: string, includeAmazon: boolean) => void;
  disabled?: boolean;
  rateLimit?: { retry_after: number } | null;
  initialIncludeAmazon?: boolean;
}

export default function Composer({
  onSubmit,
  disabled = false,
  rateLimit = null,
  initialIncludeAmazon = false,
}: ComposerProps) {
  const [value, setValue] = useState("");
  const [includeAmazon, setIncludeAmazon] = useState(initialIncludeAmazon);
  const [countdown, setCountdown] = useState(0);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!rateLimit) {
      setCountdown(0);
      return;
    }
    const target = Math.ceil(rateLimit.retry_after);
    setCountdown(target);
    const timer = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(timer);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [rateLimit]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 140) + "px";
  }, [value]);

  const submit = () => {
    const trimmed = value.trim();
    if (!trimmed || disabled || countdown > 0) return;
    onSubmit(trimmed, includeAmazon);
    setValue("");
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const isRateLimited = countdown > 0;

  return (
    <div className="composer">
      <div className="composer__inner">
        {isRateLimited && (
          <div className="composer__ratebar" role="alert">
            <span>Search limit reached. You can search again in</span>
            <span className="composer__ratebar-countdown">{countdown}s</span>
          </div>
        )}

        <div className="composer__row">
          <textarea
            ref={taRef}
            className="composer__input"
            placeholder="Ask for a product, refine the comparison, or follow up…"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            disabled={disabled || isRateLimited}
            aria-label="Follow-up message"
          />
          {/* Channel toggle hidden pre-search
          <div className="composer__sidebar-controls">
            <label
              className={`composer__amazon-toggle ${includeAmazon ? "is-on" : ""}`}
              title="Include Amazon in the next search (international)"
            >
              <input
                type="checkbox"
                checked={includeAmazon}
                onChange={(e) => setIncludeAmazon(e.target.checked)}
              />
              Include Amazon
            </label>
          </div>
          */}
          <button
            type="button"
            className="composer__send"
            onClick={submit}
            disabled={disabled || isRateLimited || !value.trim()}
            aria-label="Send message"
          >
            <SendIcon size={14} />
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
