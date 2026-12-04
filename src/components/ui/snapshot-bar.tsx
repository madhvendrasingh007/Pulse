"use client";

import { useState } from "react";
import { Camera, Check } from "lucide-react";
import { monthOf, useMonthSnapshots } from "@/lib/pulse/snapshots";
import type { Page } from "@/lib/pulse/shared";

const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

/** The single snapshot control used across pages. Saving updates that date in History. */
export function SnapshotBar({ page, date, onSave }: { page: Page; date: string; onSave: (page: Page, date: string) => void }) {
  const snapshots = useMonthSnapshots(monthOf(date));
  const [justSaved, setJustSaved] = useState(false);
  const saved = snapshots[date];
  const lastSave = saved?.saves.slice().reverse().find(item => item.page === page) ?? saved?.saves.at(-1);
  const prettyDate = new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  const save = () => {
    onSave(page, date);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2200);
  };
  return <section className="snapbar" aria-label={`${page} snapshot`}>
    <div className="snapbar-copy">
      <b>Snapshot · {prettyDate}</b>
      <small>{lastSave ? `Last saved ${clock(lastSave.at)}${lastSave.page !== page ? ` from ${lastSave.page}` : ""}. Saving again updates it.` : "Not saved yet. It is also captured automatically before the day ends."}</small>
    </div>
    <button type="button" className={`snapbar-btn${justSaved ? " is-saved" : ""}`} onClick={save} aria-live="polite">
      {justSaved ? <><Check size={15}/> Saved to History</> : <><Camera size={15}/> Save to snapshot</>}
    </button>
  </section>;
}
