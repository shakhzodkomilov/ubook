import { clamp, longTableLength, nextTableLabel, snap } from "./layout";
import type { ItemDraft, Plan, VenueItem, Zone } from "./types";

const HISTORY_LIMIT = 60;

export type VenueState = {
  plan: Plan;
  past: Plan[];
  future: Plan[];
  /** What guests see; null when the plan was never published. */
  published: Plan | null;
  /** True while the plan differs from what guests see. */
  dirty: boolean;
};

/** Changes to one item; table, lamp and decor fields each belong to their own kind. */
export type ItemPatch = VenueItem extends infer T
  ? T extends VenueItem
    ? Partial<Omit<T, "id" | "kind">>
    : never
  : never;
export type RoomPatch = Partial<
  Pick<Zone, "name" | "width" | "length" | "wallHeight" | "floor" | "wallColor">
>;

export type VenueAction =
  | { type: "add"; zoneId: string; draft: ItemDraft; snapOn: boolean }
  | { type: "update"; zoneId: string; id: number; patch: ItemPatch }
  | { type: "duplicate"; zoneId: string; id: number; snapOn: boolean }
  | { type: "remove"; zoneId: string; id: number }
  | { type: "room"; zoneId: string; patch: RoomPatch }
  | { type: "addZone" }
  /** A drag in progress: moves the item without a history step. */
  | { type: "drag"; zoneId: string; id: number; x: number; y: number }
  /** A drag ended: records the plan from before it as one history step. */
  | { type: "dragEnd"; before: Plan }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "publish" };

/** Deep equality for plan data: plain objects, arrays and primitives. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) =>
    same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]),
  );
}

/**
 * Whether the plan differs from what guests see. The next free item id is
 * bookkeeping, not layout, so adding and then deleting an item is no change.
 */
export function differs(plan: Plan, published: Plan | null): boolean {
  return !published || !same(plan.zones, published.zones);
}

/** `published` defaults to the plan itself: a venue that is up to date. */
export function initVenue(
  plan: Plan,
  published: Plan | null = plan,
): VenueState {
  return {
    plan,
    past: [],
    future: [],
    published,
    dirty: differs(plan, published),
  };
}

function mapZone(plan: Plan, zoneId: string, fn: (zone: Zone) => Zone): Plan {
  return {
    ...plan,
    zones: plan.zones.map((zone) => (zone.id === zoneId ? fn(zone) : zone)),
  };
}

/** Keeps an item inside its room and its table size in step with its seats. */
function settle(item: VenueItem, zone: Zone): VenueItem {
  const next = {
    ...item,
    x: clamp(item.x, 0, zone.width),
    y: clamp(item.y, 0, zone.length),
  };
  if (next.kind === "table" && next.shape === "round") next.d = next.w;
  return next;
}

function edit(state: VenueState, plan: Plan): VenueState {
  return {
    ...state,
    plan,
    past: [...state.past, state.plan].slice(-HISTORY_LIMIT),
    future: [],
    dirty: differs(plan, state.published),
  };
}

export function venueReducer(
  state: VenueState,
  action: VenueAction,
): VenueState {
  const { plan } = state;

  switch (action.type) {
    case "add": {
      const id = plan.nextId;
      const next = mapZone(plan, action.zoneId, (zone) => {
        const base = {
          id,
          rot: 0,
          x: snap(zone.width / 2, action.snapOn),
          y: snap(zone.length / 2, action.snapOn),
        };
        const item = (
          action.draft.kind === "table"
            ? { ...action.draft, ...base, label: nextTableLabel(zone) }
            : { ...action.draft, ...base }
        ) as VenueItem;
        return { ...zone, items: [...zone.items, item] };
      });
      return edit(state, { ...next, nextId: id + 1 });
    }

    case "update": {
      const next = mapZone(plan, action.zoneId, (zone) => ({
        ...zone,
        items: zone.items.map((item) => {
          if (item.id !== action.id) return item;
          const patched = { ...item, ...action.patch } as VenueItem;
          if (
            patched.kind === "table" &&
            patched.shape === "long" &&
            "seats" in action.patch
          ) {
            patched.w = longTableLength(patched.seats, patched.w);
          }
          return settle(patched, zone);
        }),
      }));
      return edit(state, next);
    }

    case "duplicate": {
      const id = plan.nextId;
      const next = mapZone(plan, action.zoneId, (zone) => {
        const source = zone.items.find((item) => item.id === action.id);
        if (!source) return zone;
        const copy = settle(
          {
            ...source,
            id,
            x: snap(source.x + 0.6, action.snapOn),
            y: snap(source.y + 0.6, action.snapOn),
          },
          zone,
        );
        if (copy.kind === "table") copy.label = nextTableLabel(zone);
        return { ...zone, items: [...zone.items, copy] };
      });
      return edit(state, { ...next, nextId: id + 1 });
    }

    case "remove":
      return edit(
        state,
        mapZone(plan, action.zoneId, (zone) => ({
          ...zone,
          items: zone.items.filter((item) => item.id !== action.id),
        })),
      );

    case "room":
      return edit(
        state,
        mapZone(plan, action.zoneId, (zone) => {
          const resized = { ...zone, ...action.patch };
          return {
            ...resized,
            items: resized.items.map((item) => settle(item, resized)),
          };
        }),
      );

    case "addZone": {
      const number =
        plan.zones.filter((zone) => zone.kind === "extra").length + 1;
      const zone: Zone = {
        id: `zone-${plan.nextId}`,
        kind: "extra",
        number,
        prefix: `Z${number}-`,
        width: 6,
        length: 5,
        wallHeight: 3,
        floor: "concrete",
        wallColor: "#efe9e2",
        items: [],
      };
      return edit(state, {
        zones: [...plan.zones, zone],
        nextId: plan.nextId + 1,
      });
    }

    case "drag":
      return {
        ...state,
        plan: mapZone(plan, action.zoneId, (zone) => ({
          ...zone,
          items: zone.items.map((item) =>
            item.id === action.id
              ? settle({ ...item, x: action.x, y: action.y }, zone)
              : item,
          ),
        })),
      };

    case "dragEnd":
      return {
        ...state,
        past: [...state.past, action.before].slice(-HISTORY_LIMIT),
        future: [],
        dirty: differs(state.plan, state.published),
      };

    case "undo": {
      const previous = state.past.at(-1);
      if (!previous) return state;
      return {
        ...state,
        plan: previous,
        past: state.past.slice(0, -1),
        future: [plan, ...state.future],
        dirty: differs(previous, state.published),
      };
    }

    case "redo": {
      const [next, ...rest] = state.future;
      if (!next) return state;
      return {
        ...state,
        plan: next,
        past: [...state.past, plan],
        future: rest,
        dirty: differs(next, state.published),
      };
    }

    case "publish":
      return { ...state, published: state.plan, dirty: false };
  }
}
