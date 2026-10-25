"use client";

import { Archive, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import type React from "react";
import { localDay } from "@/lib/pulse/shared";
import type { Page, PageHistoryEntry } from "@/lib/pulse/shared";

export function PageHistoryControls({ page, snapshot, setHistory, onReset, snapshotDate: explicitDate }: {
  page: Page;
  snapshot: unknown;
  setHistory: React.Dispatch<React.SetStateAction<PageHistoryEntry[]>>;
  onReset?: () => void;
  snapshotDate?: string;
}) {
  const [savedNotice, setSavedNotice] = useState("");
  const [autoSave, setAutoSave] = useState(false);
  const snapshotDate = explicitDate ?? (() => {
    const value = snapshot && typeof snapshot === "object" ? (snapshot as { date?: unknown }).date : undefined;
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : localDay();
  })();
  useEffect(() => {
    try {
      const pages = JSON.parse(localStorage.getItem("pulse-history-auto-pages") ?? "[]") as string[];
      setAutoSave(pages.includes(page));
    } catch { setAutoSave(false); }
  }, [page]);
  const clone = () => {
    const value = JSON.parse(JSON.stringify(snapshot)) as unknown;
    return value && typeof value === "object" && !Array.isArray(value) ? { ...(value as Record<string, unknown>), date: snapshotDate } : { date: snapshotDate, data: value };
  };
  const save = (automatic = false) => {
    const id = `${automatic ? "auto" : "manual"}-${page}-${snapshotDate}`;
    const label = `${automatic ? "Automatic" : "Manual"} · ${page} · ${snapshotDate}`;
    const entry: PageHistoryEntry = { id, savedAt: new Date().toISOString(), page, label, snapshot: clone() };
    setHistory(all => [entry, ...all.filter(saved => saved.id !== id)]);
    setSavedNotice("Saved in History. This version stays there after reset.");
  };
  const reset = () => {
    if (!onReset) return;
    if (!window.confirm(`Save the current ${page} data to History and reset this page?`)) return;
    save();
    onReset();
  };
  const toggleAutoSave = (checked: boolean) => {
    setAutoSave(checked);
    try {
      const pages = JSON.parse(localStorage.getItem("pulse-history-auto-pages") ?? "[]") as Page[];
      const next = checked ? [...new Set([...pages, page])] : pages.filter(item => item !== page);
      localStorage.setItem("pulse-history-auto-pages", JSON.stringify(next));
      window.dispatchEvent(new Event("pulse-history-auto-pages-change"));
      window.dispatchEvent(new Event("pulse-local-write"));
    } catch { /* The manual save action remains available if storage is unavailable. */ }
    if (checked) save(true);
  };

  return <section className="panel page-history-controls" aria-label={`${page} history actions`}>
    <div className="page-history-copy"><b>Keep a version of this page</b><small>Manual and daily copies update separately for this date.</small></div>
    <div className="page-history-actions"><label className="page-history-auto"><input type="checkbox" checked={autoSave} onChange={event => toggleAutoSave(event.target.checked)}/><span>Save daily snapshot</span></label><button className="secondary-btn" type="button" onClick={() => save()}><Archive size={14}/> Save to history</button>{onReset&&<button className="secondary-btn page-history-reset" type="button" onClick={reset}><RotateCcw size={14}/> Save &amp; reset</button>}</div>
    {savedNotice&&<small className="page-history-saved" role="status">{savedNotice}</small>}
  </section>;
}
