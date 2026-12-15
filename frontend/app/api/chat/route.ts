import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) headers["x-forwarded-for"] = forwardedFor;

  const userId = req.headers.get("x-user-id");
  if (userId) headers["x-user-id"] = userId;

  try {
    const upstream = await fetch(`${BACKEND_URL}/api/chat`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    const data = await upstream.json().catch(() => ({
      detail: "Invalid response from backend.",
    }));

    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { detail: "Backend search service is unreachable." },
      { status: 502 },
    );
  }
}