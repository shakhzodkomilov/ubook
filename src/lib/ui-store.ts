/*
 * Layout state shared by the sidebar and the venue editor. The menu's
 * collapsed state survives reloads; focus mode lasts until it is turned off.
 * Read with useSyncExternalStore(subscribeUi, readUi, readUiServer).
 */

export const NAV_KEY = "ubook.nav";

export type UiState = { navMin: boolean; focus: boolean };

const listeners = new Set<() => void>();
let focus = false;
let cached: UiState = { navMin: false, focus: false };

function storedNavMin(): boolean {
  try {
    return localStorage.getItem(NAV_KEY) === "min";
  } catch {
    return false;
  }
}

export function readUi(): UiState {
  const navMin = storedNavMin();
  if (cached.navMin !== navMin || cached.focus !== focus)
    cached = { navMin, focus };
  return cached;
}

const SERVER: UiState = { navMin: false, focus: false };
export const readUiServer = () => SERVER;

export function subscribeUi(callback: () => void) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

const notify = () => listeners.forEach((fn) => fn());

export function setNavMin(min: boolean) {
  try {
    localStorage.setItem(NAV_KEY, min ? "min" : "full");
  } catch {
    // Without storage the choice lasts for this page only.
  }
  notify();
}

export function setFocus(on: boolean) {
  focus = on;
  notify();
}
