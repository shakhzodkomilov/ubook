/*
 * Sample analytics until bookings come from the server. A fixed seed keeps
 * the figures the same on the server and in the browser; the overview says
 * the data is sample data.
 */

export type Day = {
  date: Date;
  bookings: number;
  guests: number;
  newGuests: number;
  returningGuests: number;
  noShows: number;
  /** So'm. */
  revenue: number;
};

export type Period = 7 | 30 | 90;
export const PERIODS: Period[] = [7, 30, 90];

export type Point = {
  /** First day the point covers. */
  start: Date;
  /** Days covered: 1, or 7 for weeks (the latest week may be shorter). */
  days: number;
  bookings: number;
  revenue: number;
  newGuests: number;
  returningGuests: number;
  noShows: number;
};

export function sampleDays(end = new Date(2026, 11, 3), count = 180): Day[] {
  let seed = 42;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const days: Day[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const date = new Date(end);
    date.setDate(end.getDate() - i);
    const weekday = date.getDay();
    const weekend = weekday === 5 || weekday === 6 || weekday === 0;
    const trend = 1 + (count - 1 - i) * 0.0015;
    const bookings = Math.round(
      (weekend ? 54 : 36) * trend * (0.85 + random() * 0.3),
    );
    const guests = Math.round(bookings * (2.4 + random() * 0.5));
    const newGuests = Math.round(guests * (0.3 + random() * 0.12));
    const noShows = Math.round(bookings * (0.03 + random() * 0.06));
    const revenue = Math.round(guests * (165000 + random() * 50000));
    days.push({
      date,
      bookings,
      guests,
      newGuests,
      returningGuests: guests - newGuests,
      noShows,
      revenue,
    });
  }
  return days;
}

const sum = (days: Day[], key: keyof Omit<Day, "date">) =>
  days.reduce((total, day) => total + day[key], 0);

/** Daily points, or weekly ones for 90 days so the bars stay readable. */
export function points(days: Day[], period: Period): Point[] {
  const current = days.slice(-period);
  const size = period === 90 ? 7 : 1;
  const out: Point[] = [];
  for (let i = 0; i < current.length; i += size) {
    const group = current.slice(i, i + size);
    out.push({
      start: group[0].date,
      days: group.length,
      bookings: sum(group, "bookings"),
      revenue: sum(group, "revenue"),
      newGuests: sum(group, "newGuests"),
      returningGuests: sum(group, "returningGuests"),
      noShows: sum(group, "noShows"),
    });
  }
  return out;
}

export type Totals = {
  bookings: number;
  revenue: number;
  guests: number;
  noShowRate: number;
};

export function totals(days: Day[]): Totals {
  const bookings = sum(days, "bookings");
  return {
    bookings,
    revenue: sum(days, "revenue"),
    guests: sum(days, "guests"),
    noShowRate: bookings ? sum(days, "noShows") / bookings : 0,
  };
}

/** This period and the one right before it, for the comparisons. */
export function compare(
  days: Day[],
  period: Period,
): { current: Totals; previous: Totals } {
  return {
    current: totals(days.slice(-period)),
    previous: totals(days.slice(-2 * period, -period)),
  };
}

/** No-show rate per weekday, Monday first. Weekday 0 is Sunday, as in Date. */
export function noShowsByWeekday(
  days: Day[],
  period: Period,
): { weekday: number; rate: number }[] {
  const current = days.slice(-period);
  return [1, 2, 3, 4, 5, 6, 0].map((weekday) => {
    const matching = current.filter((day) => day.date.getDay() === weekday);
    const bookings = sum(matching, "bookings");
    return {
      weekday,
      rate: bookings ? sum(matching, "noShows") / bookings : 0,
    };
  });
}

export const OCCUPANCY_HOURS = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];

/** Share of tables taken, by weekday (Monday first) and hour: a lunch bump and a bigger evening peak. */
export function occupancy(): number[][] {
  return [0, 1, 2, 3, 4, 5, 6].map((row) =>
    OCCUPANCY_HOURS.map((hour, column) => {
      const lunch = Math.exp(-((hour - 13) ** 2) / 1.5) * 0.45;
      const dinner =
        Math.exp(-((hour - 20) ** 2) / 4) * (row >= 4 ? 0.95 : 0.72);
      return Math.min(
        0.98,
        0.08 + lunch + dinner + ((row * 7 + column * 3) % 5) * 0.012,
      );
    }),
  );
}

/** A round axis maximum: 1, 2, 2.5 or 5 times a power of ten. */
export function niceMax(value: number): number {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const m = value / power;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * power;
}
