import { describe, expect, test } from "bun:test";

import { SAMPLE_PLAN } from "./sample";
import { SETUP_DEFAULTS, autoLayout, buildPlan } from "./setup";
import { parseVenue } from "./storage";
import { planIssues, planStats, walkway, zoneStats } from "./summary";
import type { TableItem } from "./types";

const table = (over: Partial<TableItem>): TableItem => ({
  id: 1,
  kind: "table",
  label: "1",
  shape: "square",
  seats: 4,
  w: 0.9,
  d: 0.9,
  x: 2,
  y: 2,
  rot: 0,
  color: "#000",
  chairColor: "#000",
  bookable: true,
  ...over,
});

describe("summary", () => {
  test("counts tables, seats, lamps and other items in a zone", () => {
    const hall = SAMPLE_PLAN.zones[0];
    const stats = zoneStats(hall);
    expect(stats.tables).toBe(8);
    expect(stats.tables + stats.lamps + stats.other).toBe(hall.items.length);
  });

  test("totals the whole plan and groups tables by size", () => {
    const stats = planStats(SAMPLE_PLAN);
    expect(stats.zones).toBe(3);
    expect(stats.tables).toBe(13);
    const grouped = Object.values(stats.sizes).reduce((a, b) => a + b, 0);
    expect(grouped).toBe(stats.tables);
    expect(stats.onlineTables).toBeLessThanOrEqual(stats.tables);
  });

  test("walkway counts chairs on both tables and the table's turn", () => {
    // 90 cm tables 2.7 m apart: 2.7 − 0.9 − 0.9 of chairs = 0.9 m free.
    expect(walkway(table({ x: 2 }), table({ x: 4.7 }))).toBeCloseTo(0.9);
    const long = table({ w: 1.8, d: 0.9, x: 2 });
    expect(walkway(long, table({ x: 5 }))).toBeCloseTo(0.75);
    expect(walkway({ ...long, rot: 90 }, table({ x: 5 }))).toBeCloseTo(1.2);
  });

  test("flags tables too close, duplicate numbers and empty zones", () => {
    const plan = {
      nextId: 9,
      zones: [
        {
          ...SAMPLE_PLAN.zones[0],
          id: "a",
          items: [
            table({ id: 1, label: "1", x: 2 }),
            table({ id: 2, label: "1", x: 4 }),
          ],
        },
        { ...SAMPLE_PLAN.zones[1], id: "b", items: [] },
      ],
    };
    const kinds = planIssues(plan).map((i) => i.kind);
    expect(kinds).toEqual(["tight", "labels", "empty"]);
  });

  test("the sample plan has exactly one tight spot to show the checklist", () => {
    const tight = planIssues(SAMPLE_PLAN).filter((i) => i.kind === "tight");
    expect(tight).toHaveLength(1);
  });
});

describe("setup", () => {
  test("lays out the default hall without leaving tables out", () => {
    const { placed, wanted } = autoLayout(
      SETUP_DEFAULTS.rooms.hall,
      SETUP_DEFAULTS.mix.hall,
    );
    expect(wanted).toBe(10);
    expect(placed).toHaveLength(10);
    for (const p of placed) {
      expect(p.x).toBeLessThanOrEqual(12);
      expect(p.y).toBeLessThanOrEqual(8);
    }
  });

  test("says when tables don't fit", () => {
    const { placed, wanted } = autoLayout({ width: 4, length: 3 }, [5, 5, 5]);
    expect(wanted).toBe(15);
    expect(placed.length).toBeLessThan(wanted);
  });

  test("builds a plan with numbered tables and open-air zones without walls", () => {
    const plan = buildPlan({ ...SETUP_DEFAULTS, zones: ["hall", "terrace"] });
    expect(plan.zones.map((z) => z.id)).toEqual(["hall", "terrace"]);
    expect(plan.zones[1].wallHeight).toBe(0);
    const labels = plan.zones[1].items.map((i) => (i as TableItem).label);
    expect(labels[0]).toBe("T1");
    const ids = plan.zones.flatMap((z) => z.items.map((i) => i.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(plan.nextId).toBeGreaterThan(Math.max(...ids));
    expect(planIssues(plan).filter((i) => i.kind === "tight")).toHaveLength(0);
  });
});

describe("storage", () => {
  test("reads a saved venue and rejects anything else", () => {
    const saved = { name: "Bahor", plan: SAMPLE_PLAN, published: null };
    expect(parseVenue(JSON.stringify(saved))?.name).toBe("Bahor");
    expect(parseVenue("")).toBeNull();
    expect(parseVenue("{bad")).toBeNull();
    expect(parseVenue(JSON.stringify({ name: 1 }))).toBeNull();
  });

  test("older saves without a published copy are read sensibly", () => {
    const clean = parseVenue(
      JSON.stringify({ name: "A", plan: SAMPLE_PLAN, dirty: false }),
    );
    expect(clean?.published).toEqual(SAMPLE_PLAN);
    const draft = parseVenue(
      JSON.stringify({ name: "A", plan: SAMPLE_PLAN, dirty: true }),
    );
    expect(draft?.published).toBeNull();
  });
});
