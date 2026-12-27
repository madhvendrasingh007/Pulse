import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { connectMongo } from "@/lib/db/mongoose";
import { PulseState } from "@/models/pulse-state";

const staticKeys = new Set(["pulse-habits", "pulse-weight-logs", "pulse-energy-profile", "pulse-exercise-burns", "pulse-calorie-targets", "pulse-nutrition-goals", "pulse-activity-factor", "pulse-events", "pulse-weekly-workouts", "pulse-workout-history", "pulse-workout-completions", "pulse-workout-week-history", "pulse-active-workout-week", "pulse-page-history", "pulse-history-auto-pages", "pulse-food-logs", "pulse-quick-dish-edits", "pulse-quick-dish-removed", "pulse-workout-template", "pulse-workout-focus", "pulse-workout-alternatives", "pulse-face-routine", "pulse-theme"]);
/** One record of saved daily snapshots per calendar month, e.g. pulse-snapshots-2026-05. */
const isAllowedKey = (key: string) => staticKeys.has(key) || /^pulse-snapshots-\d{4}-(0[1-9]|1[0-2])$/.test(key);
const changesSchema = z.record(z.string(), z.unknown()).refine((record) => Object.keys(record).every(isAllowedKey), "Unsupported PULSE data field");
const putSchema = z.object({ changes: changesSchema });

async function owner() {
  const session = await auth();
  const ownerId = session?.user?.email?.trim().toLowerCase();
  return ownerId || null;
}

const noStore = { "Cache-Control": "private, no-store, max-age=0" };

export async function GET() {
  const ownerId = await owner();
  if (!ownerId) return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: noStore });
  try {
    await connectMongo();
    const record = await PulseState.findOne({ ownerId }).lean();
    return NextResponse.json({ data: record?.data ?? null, updatedAt: record?.updatedAt ?? null }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "Your secure data store is temporarily unavailable." }, { status: 503, headers: noStore });
  }
}

/**
 * Saves only the keys the browser changed. Each key is replaced on its own, so a
 * phone that is behind can no longer overwrite (or block) a laptop's newer
 * workouts, and an untouched key is never rewritten with stale data.
 */
export async function PUT(request: Request) {
  const ownerId = await owner();
  if (!ownerId) return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: noStore });
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 4_000_000) return NextResponse.json({ error: "PULSE data is too large to save." }, { status: 413, headers: noStore });
  let changes: Record<string, unknown>;
  try {
    changes = putSchema.parse(await request.json()).changes;
  } catch {
    return NextResponse.json({ error: "The PULSE data was invalid." }, { status: 400, headers: noStore });
  }
  const keys = Object.keys(changes);
  if (!keys.length) return NextResponse.json({ ok: true, saved: [] }, { headers: noStore });
  const $set = Object.fromEntries(keys.map((key) => [`data.${key}`, changes[key]]));
  try {
    await connectMongo();
    const run = () => PulseState.findOneAndUpdate({ ownerId }, { $set }, { upsert: true, new: true, runValidators: false }).lean();
    let record;
    try { record = await run(); }
    catch (error) {
      if ((error as { code?: number })?.code !== 11000) throw error;
      record = await run();
    }
    return NextResponse.json({ ok: true, saved: keys, updatedAt: record?.updatedAt ?? new Date() }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "Your changes could not be saved. Please retry once the data store is online." }, { status: 503, headers: noStore });
  }
}

export async function DELETE() {
  const ownerId = await owner();
  if (!ownerId) return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: noStore });
  try {
    await connectMongo();
    await PulseState.deleteOne({ ownerId });
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "Your private data could not be erased. Please retry." }, { status: 503, headers: noStore });
  }
}
