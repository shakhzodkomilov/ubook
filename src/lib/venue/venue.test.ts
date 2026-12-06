import { describe, expect, test } from "bun:test";

import { CATALOG } from "./catalog";
import { chairSpots, longTableLength, nextTableLabel } from "./layout";
import { initVenue, venueReducer, type VenueState } from "./reducer";
import { SAMPLE_PLAN } from "./sample";
import type { TableItem } from "./types";

const hall = () => SAMPLE_PLAN.zones[0];
const fresh = (): VenueState => initVenue(structuredClone(SAMPLE_PLAN));
const tableIn = (state: VenueState, id: number) =>
  state.plan.zones[0].items.find((item) => item.id === id) as TableItem;

describe("chairSpots", () => {
  test("a round table spreads its chairs evenly, backs facing out", () => {
    const spots = chairSpots({ shape: "round", w: 1, d: 1, seats: 4 });
    expect(spots).toHaveLength(4);
    for (const spot of spots)
      expect(Math.hypot(spot.x, spot.y)).toBeCloseTo(0.82);
    expect(spots[0].y).toBeCloseTo(-0.82);
    expect(spots[0].turn).toBe(-180);
  });

  test("a square table deals chairs round its four sides", () => {
    const spots = chairSpots({ shape: "square", w: 0.9, d: 0.9, seats: 4 });
    expect(spots.map((s) => s.turn).sort()).toEqual([-90, 0, 180, 90].sort());
  });

  test("a long table puts one chair at each end from six seats", () => {
    const six = chairSpots({ shape: "long", w: 1.8, d: 0.9, seats: 6 });
    expect(six.filter((s) => Math.abs(s.turn) === 90)).toHaveLength(2);
    const four = chairSpots({ shape: "long", w: 1.8, d: 0.9, seats: 4 });
    expect(four.filter((s) => Math.abs(s.turn) === 90)).toHaveLength(0);
  });

  test("a long table grows to give every chair 60 cm", () => {
    expect(longTableLength(10, 1.8)).toBeCloseTo(2.4);
    expect(longTableLength(4, 1.8)).toBe(1.8);
  });
});

test("nextTableLabel fills the first free number with the zone's prefix", () => {
  expect(nextTableLabel(hall())).toBe("9");
  expect(nextTableLabel(SAMPLE_PLAN.zones[1])).toBe("T5");
});

describe("venueReducer", () => {
  test("adds an item in the middle of the room with the next table number", () => {
    const draft = CATALOG.find((entry) => entry.key === "roundTable")!.draft;
    const state = venueReducer(fresh(), {
      type: "add",
      zoneId: "hall",
      draft,
      snapOn: true,
    });
    const added = state.plan.zones[0].items.at(-1) as TableItem;
    expect(added).toMatchObject({ id: 100, label: "9", x: 6, y: 4 });
    expect(state.plan.nextId).toBe(101);
    expect(state.dirty).toBe(true);
  });

  test("undo and redo walk the history", () => {
    let state = venueReducer(fresh(), {
      type: "update",
      zoneId: "hall",
      id: 1,
      patch: { x: 3 },
    });
    expect(tableIn(state, 1).x).toBe(3);
    state = venueReducer(state, { type: "undo" });
    expect(tableIn(state, 1).x).toBe(1.9);
    state = venueReducer(state, { type: "redo" });
    expect(tableIn(state, 1).x).toBe(3);
  });

  test("a drag is one undo step, however many moves it had", () => {
    const start = fresh();
    let state = venueReducer(start, {
      type: "drag",
      zoneId: "hall",
      id: 1,
      x: 2,
      y: 2,
    });
    state = venueReducer(state, {
      type: "drag",
      zoneId: "hall",
      id: 1,
      x: 3,
      y: 3,
    });
    expect(state.past).toHaveLength(0);
    state = venueReducer(state, { type: "dragEnd", before: start.plan });
    expect(state.past).toHaveLength(1);
    state = venueReducer(state, { type: "undo" });
    expect(tableIn(state, 1).x).toBe(1.9);
  });

  test("keeps items inside the room, also when the room shrinks", () => {
    let state = venueReducer(fresh(), {
      type: "drag",
      zoneId: "hall",
      id: 1,
      x: 40,
      y: -3,
    });
    expect(tableIn(state, 1)).toMatchObject({ x: 12, y: 0 });
    state = venueReducer(state, {
      type: "room",
      zoneId: "hall",
      patch: { width: 6 },
    });
    expect(tableIn(state, 1).x).toBe(6);
  });

  test("more seats lengthen a long table", () => {
    const state = venueReducer(fresh(), {
      type: "update",
      zoneId: "hall",
      id: 5,
      patch: { seats: 12 },
    });
    expect(tableIn(state, 5).w).toBeCloseTo(3);
  });

  test("duplicating a table gives the copy a new number beside the original", () => {
    const state = venueReducer(fresh(), {
      type: "duplicate",
      zoneId: "hall",
      id: 1,
      snapOn: true,
    });
    expect(state.plan.zones[0].items.at(-1)).toMatchObject({
      id: 100,
      label: "9",
      x: 2.5,
      y: 2.5,
    });
  });

  test("publishing clears the draft flag and keeps the history", () => {
    let state = venueReducer(fresh(), {
      type: "remove",
      zoneId: "hall",
      id: 12,
    });
    state = venueReducer(state, { type: "publish" });
    expect(state.dirty).toBe(false);
    expect(state.past).toHaveLength(1);
  });

  test("undoing back to the published plan clears unpublished changes", () => {
    let state = venueReducer(fresh(), {
      type: "update",
      zoneId: "hall",
      id: 12,
      patch: { x: 1 },
    });
    expect(state.dirty).toBe(true);
    state = venueReducer(state, { type: "undo" });
    expect(state.dirty).toBe(false);
    state = venueReducer(state, { type: "redo" });
    expect(state.dirty).toBe(true);
  });

  test("an added and then deleted item counts as no change", () => {
    let state = venueReducer(fresh(), {
      type: "add",
      zoneId: "hall",
      draft: CATALOG[0].draft,
      snapOn: true,
    });
    state = venueReducer(state, {
      type: "remove",
      zoneId: "hall",
      id: state.plan.nextId - 1,
    });
    expect(state.dirty).toBe(false);
  });

  test("a plan that was never published stays unpublished", () => {
    const state = initVenue(structuredClone(SAMPLE_PLAN), null);
    expect(state.dirty).toBe(true);
    expect(venueReducer(state, { type: "publish" }).dirty).toBe(false);
  });

  test("a new zone is numbered and empty", () => {
    const state = venueReducer(fresh(), { type: "addZone" });
    expect(state.plan.zones.at(-1)).toMatchObject({
      id: "zone-100",
      kind: "extra",
      number: 1,
      items: [],
    });
  });
});
