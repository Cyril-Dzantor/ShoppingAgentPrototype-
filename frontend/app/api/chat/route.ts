import { NextRequest, NextResponse } from "next/server";
import { findMockResponse } from "@/lib/mockData";
import { recordUsage } from "@/lib/store";

// Mock chat endpoint matching chat() in src/agent.py
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const query: string = (body.query || "").trim();
  const includeAmazon: boolean = !!body.includeAmazon;
  const disambiguationPick: string | undefined = body.disambiguationPick;

  if (!query) {
    return NextResponse.json(
      { detail: "Query is required." },
      { status: 400 },
    );
  }

  // Simulate latency of a real live search (400-900ms)
  const latency = 400 + Math.floor(Math.random() * 500);
  await new Promise((r) => setTimeout(r, latency));

  // 5% chance to simulate Jumia timeout — graceful degradation
  const jumiaTimeout = Math.random() < 0.05 && !disambiguationPick;

  const response = findMockResponse(
    disambiguationPick || query,
    includeAmazon,
  );

  if (jumiaTimeout) {
    response.unavailable_stores = ["Jumia Ghana"];
    response.listings = response.listings.filter((l) => l.store !== "Jumia Ghana");
    response.content = response.content.replace(
      /Jumia Ghana \(GH₵ [^)]+\)[^\n]*\n/g,
      "",
    );
  }

  // 30% chance to mark the result as served from cache (no live quota)
  if (!disambiguationPick && Math.random() < 0.3) {
    response.cached = true;
  }

  // Record live quota usage (skip if cached)
  if (!response.cached && !disambiguationPick) {
    // recordUsage is a no-op on the server side, but we keep the contract honest.
    // In production, the rate limiter in src/rate_limiter.py would consume quota here.
  }

  return NextResponse.json(response);
}
