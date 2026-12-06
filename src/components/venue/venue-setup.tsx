"use client";

import {
  Check,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Crown,
  Home,
  Martini,
  Minus,
  PartyPopper,
  Plus,
  Sun,
  TriangleAlert,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { FLOORS } from "@/lib/venue/catalog";
import {
  SETUP_DEFAULTS,
  SETUP_ZONES,
  TABLE_TYPES,
  autoLayout,
  buildPlan,
  type PlaceKind,
  type SetupRoom,
  type SetupState,
  type SetupZoneKind,
} from "@/lib/venue/setup";
import { saveVenue } from "@/lib/venue/storage";
import type { FloorMaterial } from "@/lib/venue/types";
import { cn } from "@/lib/utils";

import { ICON_BUTTON, ItemIcon, SEGMENT_BUTTON, SEGMENT_GROUP } from "./fields";

const STEPS = ["restaurant", "zones", "rooms", "tables"] as const;
const PLACES: { key: PlaceKind; Icon: LucideIcon }[] = [
  { key: "cafe", Icon: Coffee },
  { key: "restaurant", Icon: UtensilsCrossed },
  { key: "banquet", Icon: PartyPopper },
];
const ZONE_ICON: Record<SetupZoneKind, LucideIcon> = {
  hall: Home,
  terrace: Sun,
  vip: Crown,
  bar: Martini,
};
const TYPE_ICON = {
  two: "M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10",
  four: "M7 7h10v10H7z",
  six: "M3 8h18v8H3z",
} as const;

const OPTION =
  "flex w-full items-center gap-3.5 rounded-[14px] border border-border bg-card p-4 text-left transition-[border-color,box-shadow,transform] duration-150 hover:border-input active:scale-[.99] aria-checked:border-foreground aria-checked:shadow-[inset_0_0_0_1px_var(--color-foreground)]";
const OPTION_ICON =
  "grid size-11 shrink-0 place-items-center rounded-xl bg-muted";
const INPUT =
  "h-12 w-full min-w-0 rounded-[10px] border border-input bg-card px-3.5 text-base transition-colors hover:border-foreground";
const H1 = "text-[32px] leading-[1.15] font-semibold tracking-[-0.03em]";

/** Preview room size in pixels, keeping the room's proportions. */
const scaleFor = (room: Pick<SetupRoom, "width" | "length">) =>
  Math.min(460 / room.width, 360 / room.length, 48);

/**
 * First-visit setup in four steps: the restaurant, its zones, each zone's
 * size and floor, then a starting set of tables. A live preview beside the
 * questions shows the result. Finishing saves the plan and opens the editor.
 */
export function VenueSetup() {
  const t = useTranslations("venue.setup");
  const tVenue = useTranslations("venue");
  const format = useFormatter();
  const router = useRouter();

  const [setup, setSetup] = useState<SetupState>({
    ...SETUP_DEFAULTS,
    zones: ["hall", "terrace"],
  });
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [roomKey, setRoomKey] = useState<SetupZoneKind>("hall");

  const chosen = SETUP_ZONES.filter((z) => setup.zones.includes(z));
  const current = chosen.includes(roomKey) ? roomKey : chosen[0];
  const room = current ? setup.rooms[current] : SETUP_DEFAULTS.rooms.hall;
  const mix = current ? setup.mix[current] : SETUP_DEFAULTS.mix.hall;
  const layout = autoLayout(room, mix);

  const blocked =
    (step === 0 && !setup.name.trim()) || (step === 1 && chosen.length === 0);
  const go = (next: number) => {
    setDirection(next >= step ? "forward" : "back");
    setStep(next);
  };
  const patchRoom = (patch: Partial<SetupRoom>) =>
    current &&
    setSetup((s) => ({
      ...s,
      rooms: { ...s.rooms, [current]: { ...s.rooms[current], ...patch } },
    }));
  const setCount = (index: number, value: number) =>
    current &&
    setSetup((s) => {
      const next = [...s.mix[current]] as SetupState["mix"][SetupZoneKind];
      next[index] = Math.max(0, Math.min(30, value));
      return { ...s, mix: { ...s.mix, [current]: next } };
    });
  const finish = () => {
    saveVenue({
      name: setup.name.trim(),
      plan: buildPlan({ ...setup, zones: chosen }),
      published: null,
    });
    router.push("/dashboard/venue");
  };

  const zoneTabs = chosen.length > 1 && (
    <div
      role="group"
      aria-label={t("zonePick")}
      className={cn(SEGMENT_GROUP, "self-start")}
    >
      {chosen.map((z) => (
        <button
          key={z}
          type="button"
          aria-pressed={z === current}
          onClick={() => setRoomKey(z)}
          className={SEGMENT_BUTTON}
        >
          {tVenue(`zones.${z}`)}
        </button>
      ))}
    </div>
  );

  const placed = step === 3 ? layout.placed : [];
  const seats = placed.reduce((n, p) => n + p.type.seats, 0);
  const scale = scaleFor(room);

  return (
    <main id="main" className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-4 border-b border-border px-6 py-4 lg:px-8">
        <h1 className="flex-1 text-lg font-semibold">{t("title")}</h1>
        <Link
          href="/dashboard"
          className="inline-flex h-10 items-center rounded-[10px] border border-border bg-card px-4 font-medium transition-colors hover:border-foreground"
        >
          {t("later")}
        </Link>
      </header>

      <nav aria-label={t("stepsLabel")} className="px-6 pt-6 lg:px-8">
        <ol className="mx-auto grid max-w-[1120px] grid-cols-4 gap-3">
          {STEPS.map((key, i) => {
            const done = i < step;
            const now = i === step;
            return (
              <li key={key} className="flex min-w-0 flex-col gap-2.5">
                <span
                  aria-hidden="true"
                  className="h-1 overflow-hidden rounded-sm bg-secondary"
                >
                  <span
                    className="block h-full bg-foreground transition-[width] duration-500 ease-out"
                    style={{ width: done ? "100%" : now ? "50%" : "0%" }}
                  />
                </span>
                <button
                  type="button"
                  disabled={i > step + 1 || (i > step && blocked)}
                  aria-current={now ? "step" : undefined}
                  onClick={() => go(i)}
                  className="flex min-w-0 items-center gap-2.5 text-left disabled:cursor-not-allowed"
                >
                  <span
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold transition-colors duration-300",
                      done || now
                        ? "bg-foreground text-background"
                        : "bg-card text-muted-foreground shadow-[inset_0_0_0_1px_var(--color-border)]",
                    )}
                  >
                    {done ? (
                      <Check
                        aria-hidden="true"
                        className="size-4"
                        strokeWidth={2.5}
                      />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span className="flex min-w-0 flex-col leading-tight max-sm:sr-only">
                    <span className="text-[13px] text-muted-foreground">
                      {t("step", { n: i + 1 })}
                    </span>
                    <span className="truncate font-medium">
                      {t(`steps.${key}`)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="mx-auto grid w-full max-w-[1184px] flex-1 grid-cols-1 items-start gap-8 p-6 lg:grid-cols-2 lg:p-8">
        <div className="flex min-w-0 flex-col gap-6">
          <section
            key={step}
            className={cn(
              "flex flex-col gap-6",
              direction === "forward" ? "enter-right" : "enter-left",
            )}
          >
            {step === 0 && (
              <>
                <div>
                  <h2 className={H1}>{t("nameTitle")}</h2>
                  <p className="mt-2 text-muted-foreground">{t("nameBody")}</p>
                </div>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  {t("name")}
                  <input
                    type="text"
                    value={setup.name}
                    maxLength={40}
                    autoComplete="organization"
                    onChange={(e) =>
                      setSetup((s) => ({ ...s, name: e.target.value }))
                    }
                    className={INPUT}
                  />
                </label>
                <div
                  role="radiogroup"
                  aria-labelledby="place-label"
                  className="flex flex-col gap-2.5"
                >
                  <span id="place-label" className="text-sm font-medium">
                    {t("placeLabel")}
                  </span>
                  {PLACES.map(({ key, Icon }) => (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={setup.place === key}
                      onClick={() => setSetup((s) => ({ ...s, place: key }))}
                      className={OPTION}
                    >
                      <span className={OPTION_ICON}>
                        <Icon
                          data-anim="bob"
                          aria-hidden="true"
                          className="size-[22px]"
                          strokeWidth={1.6}
                        />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-medium">
                          {t(`places.${key}.label`)}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {t(`places.${key}.meta`)}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <div>
                  <h2 className={H1}>{t("zonesTitle")}</h2>
                  <p className="mt-2 text-muted-foreground">{t("zonesBody")}</p>
                </div>
                <div role="group" className="flex flex-col gap-2.5">
                  {SETUP_ZONES.map((z) => {
                    const Icon = ZONE_ICON[z];
                    const on = setup.zones.includes(z);
                    return (
                      <button
                        key={z}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        onClick={() =>
                          setSetup((s) => ({
                            ...s,
                            zones: on
                              ? s.zones.filter((x) => x !== z)
                              : [...s.zones, z],
                          }))
                        }
                        className={OPTION}
                      >
                        <span className={OPTION_ICON}>
                          <Icon
                            data-anim="bob"
                            aria-hidden="true"
                            className="size-[22px]"
                            strokeWidth={1.6}
                          />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="font-medium">
                            {tVenue(`zones.${z}`)}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            {t(`zoneMeta.${z}`)}
                          </span>
                        </span>
                        <span
                          aria-hidden="true"
                          className={cn(
                            "grid size-[22px] shrink-0 place-items-center rounded-md border-[1.5px] transition-colors",
                            on
                              ? "border-foreground bg-foreground text-background"
                              : "border-input text-transparent",
                          )}
                        >
                          <Check className="size-3.5" strokeWidth={3} />
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-sm text-muted-foreground">
                  {t("zonesMore")}
                </p>
              </>
            )}

            {step === 2 && current && (
              <>
                <div>
                  <h2 className={H1}>{t("roomsTitle")}</h2>
                  <p className="mt-2 text-muted-foreground">{t("roomsBody")}</p>
                </div>
                {zoneTabs}
                <div className="grid grid-cols-2 gap-3">
                  {(["width", "length"] as const).map((key) => (
                    <label
                      key={`${current}${key}`}
                      className="flex flex-col gap-1.5 text-sm font-medium"
                    >
                      {tVenue(`room.${key}`)}
                      <input
                        type="number"
                        inputMode="decimal"
                        min={2}
                        max={40}
                        step={0.5}
                        defaultValue={room[key]}
                        onBlur={(e) => {
                          const v = parseFloat(e.target.value);
                          if (Number.isFinite(v))
                            patchRoom({ [key]: Math.min(40, Math.max(2, v)) });
                          else e.target.value = String(room[key]);
                        }}
                        className={cn(INPUT, "font-mono")}
                      />
                    </label>
                  ))}
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium">{t("walls")}</span>
                  <div className={cn(SEGMENT_GROUP, "self-start")}>
                    <button
                      type="button"
                      aria-pressed={!room.open}
                      onClick={() => patchRoom({ open: false })}
                      className={SEGMENT_BUTTON}
                    >
                      {t("indoor")}
                    </button>
                    <button
                      type="button"
                      aria-pressed={room.open}
                      onClick={() => patchRoom({ open: true })}
                      className={SEGMENT_BUTTON}
                    >
                      {t("openAir")}
                    </button>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium">
                    {tVenue("room.floor")}:{" "}
                    <span className="font-normal text-muted-foreground">
                      {tVenue(`room.floors.${room.floor}`)}
                    </span>
                  </span>
                  <div className="flex flex-wrap gap-2.5">
                    {(Object.keys(FLOORS) as FloorMaterial[]).map((floor) => (
                      <button
                        key={floor}
                        type="button"
                        aria-label={tVenue(`room.floors.${floor}`)}
                        title={tVenue(`room.floors.${floor}`)}
                        aria-pressed={room.floor === floor}
                        onClick={() => patchRoom({ floor })}
                        className="size-11 rounded-[10px] border border-border transition-transform hover:-translate-y-px aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-foreground"
                        style={{ background: FLOORS[floor].swatch }}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            {step === 3 && current && (
              <>
                <div>
                  <h2 className={H1}>{t("tablesTitle")}</h2>
                  <p className="mt-2 text-muted-foreground">
                    {t("tablesBody")}
                  </p>
                </div>
                {zoneTabs}
                <ul className="flex flex-col gap-2.5">
                  {TABLE_TYPES.map((type, i) => {
                    const label = t(`types.${type.key}.label`);
                    return (
                      <li
                        key={type.key}
                        className={cn(OPTION, "active:scale-100")}
                      >
                        <span className={OPTION_ICON}>
                          <ItemIcon
                            path={TYPE_ICON[type.key]}
                            className="size-[22px]"
                          />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="font-medium">{label}</span>
                          <span className="text-sm text-muted-foreground">
                            {t(`types.${type.key}.meta`)}
                          </span>
                        </span>
                        <span className="flex items-center gap-1 rounded-[10px] border border-input p-0.5">
                          <button
                            type="button"
                            aria-label={t("fewer", { type: label })}
                            disabled={mix[i] === 0}
                            onClick={() => setCount(i, mix[i] - 1)}
                            className={cn(ICON_BUTTON, "text-foreground")}
                          >
                            <Minus
                              aria-hidden="true"
                              className="size-4"
                              strokeWidth={2}
                            />
                          </button>
                          <output
                            aria-live="polite"
                            className="min-w-7 text-center font-mono font-medium"
                          >
                            {mix[i]}
                          </output>
                          <button
                            type="button"
                            aria-label={t("more", { type: label })}
                            onClick={() => setCount(i, mix[i] + 1)}
                            className={cn(ICON_BUTTON, "text-foreground")}
                          >
                            <Plus
                              data-anim="spin"
                              aria-hidden="true"
                              className="size-4"
                              strokeWidth={2}
                            />
                          </button>
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {layout.placed.length < layout.wanted && (
                  <p role="status" className="flex gap-2 text-warning">
                    <TriangleAlert
                      aria-hidden="true"
                      className="mt-0.5 size-[18px] shrink-0"
                      strokeWidth={1.8}
                    />
                    {t("overflow", {
                      placed: layout.placed.length,
                      wanted: layout.wanted,
                      width: format.number(room.width),
                      length: format.number(room.length),
                    })}
                  </p>
                )}
              </>
            )}
          </section>

          <div className="flex items-center gap-3 border-t border-border pt-6">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => go(step - 1)}
              className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-border bg-card px-4 font-medium transition-colors hover:border-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft
                data-anim="nudge-left"
                aria-hidden="true"
                className="size-4"
                strokeWidth={1.8}
              />
              {t("back")}
            </button>
            <span className="flex-1 text-center text-sm text-muted-foreground">
              {t("stepOf", { n: step + 1 })}
            </span>
            {step < 3 ? (
              <button
                type="button"
                disabled={blocked}
                onClick={() => go(step + 1)}
                className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-primary px-5 font-medium text-primary-foreground shadow-press transition-transform enabled:hover:-translate-y-px enabled:active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t("continue")}
                <ChevronRight
                  data-anim="nudge-right"
                  aria-hidden="true"
                  className="size-4"
                  strokeWidth={1.8}
                />
              </button>
            ) : (
              <button
                type="button"
                onClick={finish}
                className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-primary px-5 font-medium text-primary-foreground shadow-press transition-transform hover:-translate-y-px active:scale-[.98]"
              >
                {t("create")}
              </button>
            )}
          </div>
        </div>

        <aside
          aria-label={t("preview")}
          className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-6"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold">
              {step === 0
                ? t("guestView")
                : step === 1
                  ? t("yourZones")
                  : current
                    ? tVenue(`zones.${current}`)
                    : ""}
            </h2>
            <span className="text-sm text-muted-foreground">
              {step === 0
                ? t("bookingPage")
                : step === 1
                  ? t("zoneCount", { count: chosen.length })
                  : step === 2
                    ? tVenue("size", {
                        width: format.number(room.width),
                        length: format.number(room.length),
                      })
                    : t("tablesSeats", { tables: placed.length, seats })}
            </span>
          </div>
          <div className="relative grid h-[440px] place-items-center overflow-hidden rounded-2xl bg-stage">
            {step === 0 && (
              <div
                key="name"
                className="enter-pop flex w-[280px] flex-col gap-3 rounded-2xl bg-card p-6 shadow-[0_12px_32px_-12px_var(--shade),inset_0_0_0_1px_var(--color-border)]"
              >
                <span className="text-[13px] text-muted-foreground">
                  {t("bookAt")}
                </span>
                <span className="text-2xl leading-tight font-semibold tracking-[-0.02em] [overflow-wrap:anywhere]">
                  {setup.name.trim() || t("name")}
                </span>
                <span className="text-sm text-muted-foreground">
                  {t(`places.${setup.place}.label`)}
                </span>
                <span className="grid h-11 place-items-center rounded-[10px] bg-primary font-medium text-primary-foreground">
                  {t("chooseTime")}
                </span>
              </div>
            )}
            {step === 1 && (
              <div className="flex flex-wrap items-end justify-center gap-4 p-6">
                {chosen.map((z, i) => (
                  <div
                    key={z}
                    className="enter-pop flex flex-col items-center gap-2"
                    style={{ animationDelay: `${i * 60}ms` }}
                  >
                    <div
                      className="rounded-lg shadow-[inset_0_0_0_2px_var(--color-foreground)]"
                      style={{
                        width: setup.rooms[z].width * 9,
                        height: setup.rooms[z].length * 9,
                        background: FLOORS[setup.rooms[z].floor].swatch,
                      }}
                    />
                    <span className="text-sm font-medium">
                      {tVenue(`zones.${z}`)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {step >= 2 && current && (
              <div
                role="img"
                aria-label={t("planLabel", {
                  zone: tVenue(`zones.${current}`),
                })}
                className={cn(
                  "relative rounded-[4px] shadow-[0_0_0_3px_var(--color-foreground),0_16px_32px_-16px_var(--shade)] transition-[width,height] duration-300 ease-out",
                  room.open &&
                    "outline-2 outline-offset-[6px] outline-muted-foreground outline-dashed",
                )}
                style={{
                  width: room.width * scale,
                  height: room.length * scale,
                  background: FLOORS[room.floor].swatch,
                }}
              >
                {placed.map((p, i) => (
                  <span
                    key={`${current}${i}${p.type.key}`}
                    className="enter-pop absolute grid place-items-center text-[11px] font-semibold text-[#fdfbf8]"
                    style={{
                      left: (p.x - p.type.w / 2) * scale,
                      top: (p.y - p.type.d / 2) * scale,
                      width: p.type.w * scale,
                      height: p.type.d * scale,
                      borderRadius: p.type.shape === "round" ? "50%" : 4,
                      background: "#6b4a33",
                      boxShadow: `0 0 0 ${Math.round(0.45 * scale)}px rgba(46,41,37,.22)`,
                      animationDelay: `${i * 35}ms`,
                    }}
                  >
                    {i + 1}
                  </span>
                ))}
                <span className="absolute inset-x-0 -bottom-8 text-center font-mono text-[13px] text-muted-foreground">
                  {room.open
                    ? tVenue("dimsOpen", {
                        width: format.number(room.width),
                        length: format.number(room.length),
                      })
                    : tVenue("size", {
                        width: format.number(room.width),
                        length: format.number(room.length),
                      })}
                </span>
              </div>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {step === 0
              ? t("noteName")
              : step === 1
                ? t("noteZones")
                : step === 2
                  ? t("noteRoom")
                  : t("noteTables")}
          </p>
        </aside>
      </div>
    </main>
  );
}
