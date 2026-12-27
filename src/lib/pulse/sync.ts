/**
 * PULSE sync engine.
 *
 * localStorage stays the fast, offline-friendly working copy. Every key is synced on
 * its own: we remember what each key looked like at the last successful sync (the
 * "base"), so we always know which keys this device changed. Only those keys are
 * pushed, and every other key is refreshed from the server. This replaces the old
 * whole-document revision lock, which froze saving on phones that fell behind and
 * then discarded their unsaved edits when the page was reloaded.
 */

export const STATIC_SYNC_KEYS = ["pulse-habits", "pulse-weight-logs", "pulse-energy-profile", "pulse-exercise-burns", "pulse-calorie-targets", "pulse-nutrition-goals", "pulse-activity-factor", "pulse-events", "pulse-weekly-workouts", "pulse-workout-history", "pulse-workout-completions", "pulse-workout-week-history", "pulse-active-workout-week", "pulse-page-history", "pulse-history-auto-pages", "pulse-food-logs", "pulse-quick-dish-edits", "pulse-quick-dish-removed", "pulse-workout-template", "pulse-workout-focus", "pulse-workout-alternatives", "pulse-face-routine", "pulse-theme"];
const staticSet = new Set(STATIC_SYNC_KEYS);
const BASE_KEY = "pulse-sync-base";
const snapshotKeyPattern = /^pulse-snapshots-\d{4}-(0[1-9]|1[0-2])$/;
export const isSyncKey = (key: string) => staticSet.has(key) || snapshotKeyPattern.test(key);

export type SyncState = "syncing" | "saved" | "offline" | "error";
export type SyncStatusDetail = { state: SyncState; at: number; message?: string };

const normalise = (raw: string | null): string | null => {
  if (raw === null) return null;
  try { return JSON.stringify(JSON.parse(raw)); } catch { return null; }
};
const readBase = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(BASE_KEY) ?? "{}") as Record<string, string>; } catch { return {}; }
};
const writeBase = (base: Record<string, string>) => {
  try { localStorage.setItem(BASE_KEY, JSON.stringify(base)); } catch { /* storage full or unavailable */ }
};
const localSyncKeys = () => {
  const keys: string[] = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (key && isSyncKey(key)) keys.push(key);
  }
  return keys;
};

export function startPulseSync(handlers: { onReady: () => void; onError: (message: string) => void; onNotice: (message: string) => void }) {
  let stopped = false;
  let ready = false;
  let queue: Promise<void> = Promise.resolve();
  let pushTimer: ReturnType<typeof setTimeout> | undefined;
  let lastError = false;

  const emit = (state: SyncState, message?: string) => {
    window.dispatchEvent(new CustomEvent<SyncStatusDetail>("pulse-sync-status", { detail: { state, at: Date.now(), message } }));
  };

  const dirtyChanges = () => {
    const base = readBase();
    const changes: Record<string, unknown> = {};
    const sent: Record<string, string> = {};
    for (const key of localSyncKeys()) {
      const current = normalise(localStorage.getItem(key));
      if (current === null || current === base[key]) continue;
      changes[key] = JSON.parse(current);
      sent[key] = current;
    }
    return { changes, sent };
  };

  const send = async (keepalive = false) => {
    const { changes, sent } = dirtyChanges();
    if (!Object.keys(sent).length) return;
    const body = JSON.stringify({ changes });
    const response = await fetch("/api/state", { method: "PUT", headers: { "Content-Type": "application/json" }, body, cache: "no-store", keepalive: keepalive && body.length < 60_000 });
    if (response.status === 401) { window.location.assign("/login"); throw new Error("Your session ended. Please sign in again."); }
    if (!response.ok) throw new Error("Your changes could not be saved yet. They are kept on this device and will retry.");
    const base = readBase();
    Object.assign(base, sent);
    writeBase(base);
  };

  const receive = async () => {
    const response = await fetch("/api/state", { cache: "no-store", headers: { "Cache-Control": "no-cache" } });
    if (response.status === 401) { window.location.assign("/login"); throw new Error("Your session ended. Please sign in again."); }
    if (!response.ok) throw new Error("PULSE could not connect to your private data store.");
    const result = await response.json() as { data: Record<string, unknown> | null };
    const server = result.data ?? {};
    const base = readBase();
    let changed = false;
    for (const [key, value] of Object.entries(server)) {
      if (!isSyncKey(key)) continue;
      const serverNorm = JSON.stringify(value);
      const local = normalise(localStorage.getItem(key));
      if (local === serverNorm) { base[key] = serverNorm; continue; }
      // A key we never synced, or one that has not changed here, follows the server.
      const edited = local !== null && key in base && local !== base[key];
      if (edited) continue;
      try { localStorage.setItem(key, serverNorm); } catch { continue; }
      base[key] = serverNorm;
      changed = true;
    }
    writeBase(base);
    if (changed) window.dispatchEvent(new Event("pulse-cloud-hydrated"));
  };

  const run = (task: () => Promise<void>) => {
    const next = queue.then(task, task);
    queue = next.catch(() => undefined);
    return next;
  };

  /** Push what this device changed, then pull everything else. */
  const sync = (keepalive = false) => run(async () => {
    if (stopped) return;
    emit("syncing");
    try {
      // Pull first so a fresh device adopts the server's data before it could push defaults.
      if (!keepalive) await receive();
      await send(keepalive);
      lastError = false;
      emit("saved");
    } catch (error) {
      const offline = !navigator.onLine || error instanceof TypeError;
      emit(offline ? "offline" : "error", error instanceof Error ? error.message : undefined);
      if (!lastError && !offline) handlers.onNotice("Sync paused. Your changes stay on this device and will retry automatically.");
      lastError = true;
      throw error;
    }
  });

  const schedulePush = () => {
    if (!ready) return;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { void run(async () => { if (stopped) return; if (!Object.keys(dirtyChanges().sent).length) return; emit("syncing"); try { await send(); lastError = false; emit("saved"); } catch (error) { emit(!navigator.onLine || error instanceof TypeError ? "offline" : "error"); throw error; } }).catch(() => { if (!stopped) setTimeout(schedulePush, 6000); }); }, 400);
  };

  const refresh = () => { if (ready && !stopped && document.visibilityState === "visible") void sync().catch(() => undefined); };
  const hide = () => { if (!ready || stopped) return; if (pushTimer) clearTimeout(pushTimer); void sync(true).catch(() => undefined); };
  const onVisibility = () => { if (document.visibilityState === "hidden") hide(); else refresh(); };
  const onOnline = () => refresh();
  const interval = setInterval(refresh, 20_000);

  window.addEventListener("pulse-local-write", schedulePush);
  window.addEventListener("pulse-sync-request", refresh);
  window.addEventListener("pagehide", hide);
  window.addEventListener("pageshow", refresh);
  window.addEventListener("focus", refresh);
  window.addEventListener("online", onOnline);
  document.addEventListener("visibilitychange", onVisibility);

  const boot = async () => {
    try {
      await sync();
      ready = true;
      handlers.onReady();
      schedulePush();
    } catch (error) {
      const network = !navigator.onLine || error instanceof TypeError;
      let hasLocalData = false;
      try { hasLocalData = Boolean(localStorage.getItem("pulse-energy-profile")); } catch { /* ignore */ }
      if (network && hasLocalData) {
        ready = true;
        handlers.onReady();
        handlers.onNotice("You are offline. Changes are saved on this device and will sync when you are back.");
        return;
      }
      handlers.onError(error instanceof Error ? error.message : "PULSE could not reach your private data store.");
    }
  };
  void boot();

  return {
    stop() {
      stopped = true;
      if (pushTimer) clearTimeout(pushTimer);
      clearInterval(interval);
      window.removeEventListener("pulse-local-write", schedulePush);
      window.removeEventListener("pulse-sync-request", refresh);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}
