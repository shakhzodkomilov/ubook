/** Lengths are metres; x and y are the item's centre, from the room's left and back walls. */
export type FloorMaterial =
  "oak" | "walnut" | "terrazzo" | "concrete" | "tile" | "carpet";
export type TableShape = "round" | "square" | "long";
export type LightTone = "warm" | "neutral" | "cool";

type ItemBase = {
  id: number;
  x: number;
  y: number;
  /** Turn in degrees, clockwise seen from above. */
  rot: number;
  w: number;
  d: number;
  color: string;
};

export type TableItem = ItemBase & {
  kind: "table";
  label: string;
  shape: TableShape;
  seats: number;
  chairColor: string;
  /** Guests may pick this table when they book online. */
  bookable: boolean;
};

export type LampItem = ItemBase & {
  kind: "lamp";
  lamp: "pendant" | "floor";
  light: LightTone;
};

export type DecorItem = ItemBase & {
  kind: "chair" | "sofa" | "bar" | "plant" | "partition";
};

export type VenueItem = TableItem | LampItem | DecorItem;
export type ItemKind = VenueItem["kind"];

/** A new item before it gets an id and a place. */
export type ItemDraft =
  | Omit<TableItem, "id" | "x" | "y" | "rot" | "label">
  | Omit<LampItem, "id" | "x" | "y" | "rot">
  | Omit<DecorItem, "id" | "x" | "y" | "rot">;

export type ZoneKind = "hall" | "terrace" | "vip" | "bar" | "extra";

export type Zone = {
  id: string;
  /** hall, terrace and vip have names in the messages; extra zones are numbered. */
  kind: ZoneKind;
  number: number;
  /** A name the manager typed; replaces the kind's own name when set. */
  name?: string;
  /** Put before table numbers in this zone: T1, V1. */
  prefix: string;
  width: number;
  length: number;
  /** 0 means open air. */
  wallHeight: number;
  floor: FloorMaterial;
  wallColor: string;
  items: VenueItem[];
};

export type Plan = { zones: Zone[]; nextId: number };
