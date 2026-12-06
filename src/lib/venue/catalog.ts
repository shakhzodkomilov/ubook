import type { FloorMaterial, ItemDraft, LightTone, VenueItem } from "./types";

export type CatalogKey =
  | "roundTable"
  | "squareTable"
  | "longTable"
  | "chair"
  | "sofa"
  | "bar"
  | "pendantLamp"
  | "floorLamp"
  | "plant"
  | "partition";

export type IconKey =
  | "round"
  | "square"
  | "long"
  | "chair"
  | "sofa"
  | "bar"
  | "pendant"
  | "floorLamp"
  | "plant"
  | "partition";

const TABLE = {
  kind: "table",
  color: "#a8794f",
  chairColor: "#2e2925",
  bookable: true,
} as const;

/** What the add panel offers, in the order it shows them. */
export const CATALOG: { key: CatalogKey; icon: IconKey; draft: ItemDraft }[] = [
  {
    key: "roundTable",
    icon: "round",
    draft: { ...TABLE, shape: "round", w: 0.8, d: 0.8, seats: 2 },
  },
  {
    key: "squareTable",
    icon: "square",
    draft: { ...TABLE, shape: "square", w: 0.9, d: 0.9, seats: 4 },
  },
  {
    key: "longTable",
    icon: "long",
    draft: { ...TABLE, shape: "long", w: 1.8, d: 0.9, seats: 6 },
  },
  {
    key: "chair",
    icon: "chair",
    draft: { kind: "chair", w: 0.44, d: 0.44, color: "#2e2925" },
  },
  {
    key: "sofa",
    icon: "sofa",
    draft: { kind: "sofa", w: 2.2, d: 0.85, color: "#5f7161" },
  },
  {
    key: "bar",
    icon: "bar",
    draft: { kind: "bar", w: 3, d: 0.7, color: "#6b4a33" },
  },
  {
    key: "pendantLamp",
    icon: "pendant",
    draft: {
      kind: "lamp",
      lamp: "pendant",
      light: "warm",
      w: 0.5,
      d: 0.5,
      color: "#2e2925",
    },
  },
  {
    key: "floorLamp",
    icon: "floorLamp",
    draft: {
      kind: "lamp",
      lamp: "floor",
      light: "warm",
      w: 0.45,
      d: 0.45,
      color: "#d9c7b0",
    },
  },
  {
    key: "plant",
    icon: "plant",
    draft: { kind: "plant", w: 0.6, d: 0.6, color: "#5f7a55" },
  },
  {
    key: "partition",
    icon: "partition",
    draft: { kind: "partition", w: 2, d: 0.1, color: "#d9c7b0" },
  },
];

/** Line icons drawn from above, 24 x 24, stroke only. */
export const ICON_PATHS: Record<IconKey, string> = {
  round: "M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 2.5V4M12 20v1.5",
  square: "M7 7h10v10H7zM12 3v2M12 19v2M3 12h2M19 12h2",
  long: "M3 8h18v8H3zM7 4.5V6M12 4.5V6M17 4.5V6M7 18v1.5M12 18v1.5M17 18v1.5",
  chair: "M7 9h10v10H7zM7 5h10v2H7z",
  sofa: "M3 10h18v8H3zM5 10V6h14v4",
  bar: "M3 9h18v4H3zM5 13v7M19 13v7",
  pendant: "M12 3v6M6 15a6 6 0 0 1 12 0zM10 18.5h4",
  floorLamp: "M9 4h6l2 5H7zM12 9v11M9 20h6",
  plant:
    "M12 21v-8M12 13c0-4 3-7 7-7c0 4-3 7-7 7M12 15c0-3-2-5-6-5c0 3 2 5 6 5M8 21h8",
  partition: "M4 6h16v12H4zM9 6v12M15 6v12",
};

export function iconFor(item: VenueItem): IconKey {
  if (item.kind === "table") return item.shape;
  if (item.kind === "lamp")
    return item.lamp === "pendant" ? "pendant" : "floorLamp";
  return item.kind;
}

export const FURNITURE_COLORS = [
  "#f3ede6",
  "#d9c7b0",
  "#a8794f",
  "#6b4a33",
  "#2e2925",
  "#5f7161",
  "#3f5a7a",
  "#b5543c",
];

export const WALL_COLORS = [
  "#efe9e2",
  "#e2d6c6",
  "#cfd8d0",
  "#c9d2dc",
  "#3e4a3f",
  "#2f2a27",
];

/** Floor materials: two tones the 3D texture is drawn from, and a CSS swatch. */
export const FLOORS: Record<
  FloorMaterial,
  {
    base: string;
    line: string;
    pattern: "planks" | "speckle" | "checker";
    swatch: string;
  }
> = {
  oak: {
    base: "#c99d6e",
    line: "#b48759",
    pattern: "planks",
    swatch: "repeating-linear-gradient(0deg,#c99d6e 0 9px,#b98d60 9px 10px)",
  },
  walnut: {
    base: "#6e4a33",
    line: "#5a3c29",
    pattern: "planks",
    swatch: "repeating-linear-gradient(0deg,#6e4a33 0 9px,#5c3d2a 9px 10px)",
  },
  terrazzo: {
    base: "#e4ded6",
    line: "#a39b92",
    pattern: "speckle",
    swatch:
      "radial-gradient(#9c958e 1px,transparent 1.6px) 0 0/9px 9px,radial-gradient(#c4ad95 1.2px,transparent 1.8px) 4px 5px/11px 11px,#e4ded6",
  },
  concrete: {
    base: "#bcb7b1",
    line: "#a8a29c",
    pattern: "speckle",
    swatch:
      "radial-gradient(#aaa49e .8px,transparent 1.2px) 0 0/6px 6px,#bcb7b1",
  },
  tile: {
    base: "#ece7e1",
    line: "#cfc7be",
    pattern: "checker",
    swatch:
      "conic-gradient(#ece7e1 25%,#cfc7be 0 50%,#ece7e1 0 75%,#cfc7be 0) 0 0/24px 24px",
  },
  carpet: {
    base: "#7d3b36",
    line: "#6d322e",
    pattern: "speckle",
    swatch:
      "radial-gradient(#6d322e .8px,transparent 1.2px) 0 0/4px 4px,#7d3b36",
  },
};

export const LIGHT_COLORS: Record<LightTone, string> = {
  warm: "#ffc478",
  neutral: "#ffe8be",
  cool: "#d2e2ff",
};
