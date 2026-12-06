import type { FloorMaterial, Plan, TableItem, Zone, ZoneKind } from "./types";

export type PlaceKind = "cafe" | "restaurant" | "banquet";
export type SetupZoneKind = Exclude<ZoneKind, "extra">;
export const SETUP_ZONES: SetupZoneKind[] = ["hall", "terrace", "vip", "bar"];

/** Tables the wizard offers, smallest first. */
export const TABLE_TYPES = [
  { key: "two", shape: "round", seats: 2, w: 0.8, d: 0.8 },
  { key: "four", shape: "square", seats: 4, w: 0.9, d: 0.9 },
  { key: "six", shape: "long", seats: 6, w: 1.8, d: 0.9 },
] as const;
export type TableMix = [two: number, four: number, six: number];

export type SetupRoom = {
  width: number;
  length: number;
  open: boolean;
  floor: FloorMaterial;
};

export type SetupState = {
  name: string;
  place: PlaceKind;
  zones: SetupZoneKind[];
  rooms: Record<SetupZoneKind, SetupRoom>;
  mix: Record<SetupZoneKind, TableMix>;
};

export const SETUP_DEFAULTS: SetupState = {
  name: "",
  place: "restaurant",
  zones: ["hall"],
  rooms: {
    hall: { width: 12, length: 8, open: false, floor: "oak" },
    terrace: { width: 8, length: 5, open: true, floor: "terrazzo" },
    vip: { width: 6, length: 5, open: false, floor: "walnut" },
    bar: { width: 6, length: 4, open: false, floor: "tile" },
  },
  mix: {
    hall: [4, 4, 2],
    terrace: [2, 1, 0],
    vip: [0, 0, 1],
    bar: [3, 0, 0],
  },
};

const PREFIX: Record<SetupZoneKind, string> = {
  hall: "",
  terrace: "T",
  vip: "V",
  bar: "B",
};
const WALL_COLOR: Record<SetupZoneKind, string> = {
  hall: "#e2d6c6",
  terrace: "#efe9e2",
  vip: "#3e4a3f",
  bar: "#cfd8d0",
};

/** From the walls to the first row, and the room each table keeps around it for chairs and walking. */
const MARGIN = 0.6;
const AROUND = 1.5;

export type Placed = {
  type: (typeof TABLE_TYPES)[number];
  x: number;
  y: number;
};

/**
 * Lays tables out in rows, biggest first, from the back-left corner. Tables
 * that don't fit are left out; `wanted` says how many were asked for.
 */
export function autoLayout(
  room: Pick<SetupRoom, "width" | "length">,
  mix: TableMix,
): { placed: Placed[]; wanted: number } {
  const queue = [2, 1, 0].flatMap((i) =>
    Array.from({ length: Math.max(0, mix[i]) }, () => TABLE_TYPES[i]),
  );
  const placed: Placed[] = [];
  let x = MARGIN;
  let y = MARGIN;
  let row = 0;
  for (const type of queue) {
    const cw = type.w + AROUND;
    const ch = type.d + AROUND;
    if (x + cw > room.width) {
      x = MARGIN;
      y += row;
      row = 0;
    }
    if (y + ch > room.length) break;
    placed.push({ type, x: x + cw / 2, y: y + ch / 2 });
    x += cw;
    row = Math.max(row, ch);
  }
  return { placed, wanted: queue.length };
}

/** The plan the wizard hands to the editor. */
export function buildPlan(setup: SetupState): Plan {
  let nextId = 1;
  const zones: Zone[] = setup.zones.map((kind) => {
    const room = setup.rooms[kind];
    const { placed } = autoLayout(room, setup.mix[kind]);
    const items: TableItem[] = placed.map((p, i) => ({
      id: nextId++,
      kind: "table",
      label: PREFIX[kind] + (i + 1),
      shape: p.type.shape,
      seats: p.type.seats,
      w: p.type.w,
      d: p.type.d,
      x: Math.round(p.x * 10) / 10,
      y: Math.round(p.y * 10) / 10,
      rot: 0,
      color: kind === "terrace" ? "#f3ede6" : "#a8794f",
      chairColor: kind === "terrace" ? "#5f7161" : "#2e2925",
      bookable: true,
    }));
    return {
      id: kind,
      kind,
      number: 0,
      prefix: PREFIX[kind],
      width: room.width,
      length: room.length,
      wallHeight: room.open ? 0 : 3,
      floor: room.floor,
      wallColor: WALL_COLOR[kind],
      items,
    };
  });
  return { zones, nextId };
}
