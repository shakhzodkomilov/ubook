import { expect, test } from "bun:test";

import {
  compare,
  niceMax,
  noShowsByWeekday,
  occupancy,
  points,
  sampleDays,
} from "./sample";

const days = sampleDays();

test("the sample is the same every time, ending on 3 December 2026", () => {
  expect(sampleDays()).toEqual(days);
  expect(days).toHaveLength(180);
  expect(days.at(-1)!.date.getDate()).toBe(3);
  for (const day of days)
    expect(day.newGuests + day.returningGuests).toBe(day.guests);
});

test("30 days are 30 daily points; 90 days are 13 weekly points", () => {
  expect(points(days, 30)).toHaveLength(30);
  const weeks = points(days, 90);
  expect(weeks).toHaveLength(13);
  expect(weeks[0].days).toBe(7);
  expect(weeks.at(-1)!.days).toBe(6);
  const total = days.slice(-90).reduce((n, d) => n + d.bookings, 0);
  expect(weeks.reduce((n, w) => n + w.bookings, 0)).toBe(total);
});

test("compare splits the current period from the one before it", () => {
  const { current, previous } = compare(days, 7);
  expect(current.bookings).toBe(
    days.slice(-7).reduce((n, d) => n + d.bookings, 0),
  );
  expect(previous.bookings).toBe(
    days.slice(-14, -7).reduce((n, d) => n + d.bookings, 0),
  );
});

test("no-shows by weekday run Monday to Sunday", () => {
  expect(noShowsByWeekday(days, 30).map((d) => d.weekday)).toEqual([
    1, 2, 3, 4, 5, 6, 0,
  ]);
});

test("occupancy is 7 weekdays by 12 hours, all shares between 0 and 1", () => {
  const grid = occupancy();
  expect(grid).toHaveLength(7);
  for (const row of grid) {
    expect(row).toHaveLength(12);
    for (const value of row) expect(value).toBeGreaterThan(0);
    for (const value of row) expect(value).toBeLessThan(1);
  }
});

test.each([
  [73, 100],
  [42, 50],
  [24, 25],
  [0.8, 1],
  [0, 1],
])("niceMax(%p) is %p", (value, expected) => {
  expect(niceMax(value)).toBe(expected);
});
