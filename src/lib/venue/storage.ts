import type { Plan } from "./types";

/*
 * The venue lives in this browser until plans are stored on the server.
 * Components read it through useSyncExternalStore with these functions.
 */

export const VENUE_KEY = "ubook.venue";
const EVENT = "ubook:venue";

export type SavedVenue = {
  name: string;
  plan: Plan;
  /** What guests see; null when the venue was never published. */
  published: Plan | null;
};

const isPlan = (value: unknown): value is Plan =>
  !!value &&
  typeof value === "object" &&
  Array.isArray((value as Plan).zones) &&
  typeof (value as Plan).nextId === "number";

/** The raw stored string, so snapshots stay equal between reads. */
export function readVenueRaw(): string {
  try {
    return localStorage.getItem(VENUE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function parseVenue(raw: string): SavedVenue | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<SavedVenue> & {
      dirty?: boolean;
    };
    if (typeof value.name !== "string" || !isPlan(value.plan)) return null;
    // Saves from before the published copy kept only a flag: a clean plan
    // is what guests see; for a draft the published version is unknown.
    const published = isPlan(value.published)
      ? value.published
      : "published" in value || value.dirty
        ? null
        : value.plan;
    return { name: value.name, plan: value.plan, published };
  } catch {
    return null;
  }
}

export function saveVenue(venue: SavedVenue) {
  try {
    localStorage.setItem(VENUE_KEY, JSON.stringify(venue));
  } catch {
    // Private mode or a full disk: the editor keeps working in memory.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeVenue(callback: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === VENUE_KEY) callback();
  };
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}
