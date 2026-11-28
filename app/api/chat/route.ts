import { NextResponse } from "next/server";
import { ChatError, generateReply, type ChatTurn } from "@/lib/gemini";
import { sanitizeBudget } from "@/lib/budget";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_MESSAGES = 20;
const MAX_CHARS = 2000;

// Best-effort per-IP limiter (in-memory; resets on cold start). Protects the free quota.
const hits = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const LIMIT = 12;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  return recent.length > LIMIT;
}

const fail = (message: string, status: number, code: string) =>
  NextResponse.json({ error: message, code }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) {
    return fail("You're sending messages very quickly. Please wait a few seconds and try again.", 429, "too_fast");
  }

  let body: { messages?: unknown; budget?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail("Invalid request.", 400, "bad_request");
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return fail("Please type a message first.", 400, "empty");
  }

  const turns: ChatTurn[] = [];
  for (const m of body.messages.slice(-MAX_MESSAGES)) {
    const role = (m as { role?: unknown })?.role;
    const content = (m as { content?: unknown })?.content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") continue;
    const text = content.trim().slice(0, MAX_CHARS);
    if (text) turns.push({ role, content: text });
  }
  while (turns.length && turns[0].role !== "user") turns.shift();
  if (turns.length === 0 || turns[turns.length - 1].role !== "user") {
    return fail("Please type a message first.", 400, "empty");
  }

  try {
    const reply = await generateReply(turns, body.budget ? sanitizeBudget(body.budget) : undefined);
    return NextResponse.json({ reply }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const e = err instanceof ChatError ? err : new ChatError("Unexpected error. Please try again.", 500, "unknown");
    return fail(e.message, e.status, e.code);
  }
}
