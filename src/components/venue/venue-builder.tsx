"use client";

import {
  ChevronDown,
  ChevronLeft,
  Grid3x3,
  Magnet,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Scan,
  Undo2,
  ZoomIn,
  X,
  ZoomOut,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { Dialog } from "radix-ui";
import {
  useEffect,
  useEffectEvent,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import {
  CATALOG,
  ICON_PATHS,
  iconFor,
  type CatalogKey,
} from "@/lib/venue/catalog";
import { clamp, snap as snapTo } from "@/lib/venue/layout";
import { initVenue, venueReducer, type ItemPatch } from "@/lib/venue/reducer";
import { saveVenue, type SavedVenue } from "@/lib/venue/storage";
import { isTable, planStats } from "@/lib/venue/summary";
import type { Plan, VenueItem, Zone } from "@/lib/venue/types";
import { readUi, readUiServer, setFocus, subscribeUi } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

import { ICON_BUTTON, ItemIcon, SEGMENT_BUTTON, SEGMENT_GROUP } from "./fields";
import { ItemInspector, RoomInspector } from "./venue-inspector";
import type { CameraCommand } from "./venue-scene";
import { VenueSummary } from "./venue-summary";

const VenueScene = dynamic(
  () => import("./venue-scene").then((m) => m.VenueScene),
  {
    ssr: false,
    loading: () => <SceneLoading />,
  },
);

function SceneLoading() {
  const t = useTranslations("venue");
  return (
    <p className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
      {t("loading")}
    </p>
  );
}

const PANEL =
  "flex flex-col gap-4 bg-background p-4 xl:min-h-0 xl:overflow-y-auto";
const FLOATING =
  "bg-card shadow-[0_1px_2px_color-mix(in_oklab,var(--shade)_18%,transparent),inset_0_0_0_1px_var(--color-border)]";
const CHIP = cn(
  FLOATING,
  "pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-full px-3 font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-foreground aria-pressed:text-background",
);
const PANEL_TOGGLE = cn(ICON_BUTTON, "hidden shrink-0 xl:grid");
/**
 * Side panels open and close like drawers: the outer box animates its width
 * to zero and clips, while the panel inside keeps its width, so the content
 * slides away instead of squeezing and the 3D view widens alongside it.
 * Once closed the drawer turns invisible, so nothing in it can take focus.
 */
const DRAWER =
  "flex min-w-0 xl:min-h-0 xl:shrink-0 xl:overflow-hidden xl:transition-[width,visibility] xl:transition-discrete xl:duration-300 xl:ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none";
const DRAWER_CLOSED = "xl:w-0 xl:invisible";
const DRAWER_BODY =
  "min-w-0 flex-1 xl:flex-none xl:shrink-0 xl:transition-[translate,opacity] xl:duration-300 xl:ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none";
const PANEL_HEAD = "flex min-h-9 items-center justify-between gap-2";
const PANEL_TITLE = "font-semibold";
/** Panel tabs size to their text, a touch tighter than other toggles so long translations fit. */
const PANEL_TAB = "flex-auto px-2.5 text-sm";

/** The add panel's groups, in order, and how each item's icon moves. */
const GROUPS: { key: string; items: CatalogKey[] }[] = [
  { key: "tables", items: ["roundTable", "squareTable", "longTable"] },
  { key: "seating", items: ["chair", "sofa"] },
  { key: "barWalls", items: ["bar", "partition"] },
  { key: "lighting", items: ["pendantLamp", "floorLamp"] },
  { key: "decor", items: ["plant"] },
];
const CATALOG_ANIM: Record<CatalogKey, string> = {
  roundTable: "bob",
  squareTable: "bob",
  longTable: "bob",
  chair: "squish",
  sofa: "squish",
  bar: "slide",
  partition: "fold",
  pendantLamp: "swing",
  floorLamp: "sway",
  plant: "sway",
};
const itemAnim = (item: VenueItem) =>
  item.kind === "lamp"
    ? item.lamp === "pendant"
      ? "swing"
      : "sway"
    : item.kind === "plant"
      ? "sway"
      : item.kind === "chair" || item.kind === "sofa"
        ? "squish"
        : "bob";

function useToast() {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return {
    message,
    flash: (text: string) => {
      setMessage(text);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setMessage(""), 2600);
    },
  };
}

/** Typing in a field must not toggle panels. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
/** Space on a focused button presses it, so it only pans from elsewhere. */
const isControl = (target: EventTarget | null) =>
  isTyping(target) ||
  (target instanceof HTMLElement &&
    !!target.closest("button, a, [role=button], [role=menuitem]"));
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export function VenueBuilder({ initial }: { initial: SavedVenue }) {
  const t = useTranslations("venue");
  const format = useFormatter();

  const [state, dispatch] = useReducer(venueReducer, initial.plan, (plan) =>
    initVenue(plan, initial.published),
  );
  const [zoneId, setZoneId] = useState(initial.plan.zones[0]?.id ?? "");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [view, setView] = useState<"3d" | "top">("3d");
  const [grid, setGrid] = useState(true);
  const [snapOn, setSnapOn] = useState(true);
  const [command, setCommand] = useState<CameraCommand | null>(null);
  const [leftTab, setLeftTab] = useState<"add" | "layers">("add");
  // What is folded away: other catalog groups, non-table items in the
  // list, and the item's advanced fields. Tables always stay in view.
  const [addMore, setAddMore] = useState(false);
  const [othersOpen, setOthersOpen] = useState(false);
  const [itemMore, setItemMore] = useState(false);
  const [rightTab, setRightTab] = useState<"summary" | "room">("summary");
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [hand, setHand] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const { focus } = useSyncExternalStore(subscribeUi, readUi, readUiServer);
  const toast = useToast();

  // The plan before a drag started, recorded as one undo step when it ends.
  const dragBefore = useRef<{ plan: Plan; moved: boolean } | null>(null);

  // Keep the venue in this browser; a drag saves once, when it ends.
  useEffect(() => {
    if (dragBefore.current) return;
    saveVenue({
      name: initial.name,
      plan: state.plan,
      published: state.published,
    });
  }, [initial.name, state]);

  // Focus mode belongs to this page.
  useEffect(() => () => setFocus(false), []);

  const showLeft = leftOpen && !focus;
  const showRight = rightOpen && !focus;

  const zone =
    state.plan.zones.find((z) => z.id === zoneId) ?? state.plan.zones[0];
  const selected = zone.items.find((item) => item.id === selectedId) ?? null;
  const stats = planStats(state.plan);

  const zoneName = (z: Zone) =>
    z.name || t(`zones.${z.kind}`, { number: z.number });
  const itemName = (item: VenueItem) =>
    item.kind === "table"
      ? t("items.table", { label: item.label })
      : item.kind === "lamp"
        ? t(item.lamp === "pendant" ? "items.pendantLamp" : "items.floorLamp")
        : t(`items.${item.kind}`);
  const camera = (kind: Exclude<CameraCommand["kind"], "focus">) =>
    setCommand((c) => ({ kind, n: (c?.n ?? 0) + 1 }));
  const openZone = (id: string, itemId: number | null = null) => {
    setZoneId(id);
    setSelectedId(itemId);
  };

  const update = (id: number, patch: ItemPatch) =>
    dispatch({ type: "update", zoneId: zone.id, id, patch });
  const remove = (item: VenueItem) => {
    dispatch({ type: "remove", zoneId: zone.id, id: item.id });
    setSelectedId(null);
    toast.flash(t("deleted", { item: itemName(item) }));
  };
  const publish = () => {
    dispatch({ type: "publish" });
    toast.flash(t("publishedToast"));
  };

  // One keyboard map for the whole page. Keys are ignored while typing.
  const onKey = useEffectEvent((e: globalThis.KeyboardEvent) => {
    // The shortcut sheet handles its own keys (Esc closes it).
    if (keysOpen) return;
    if (e.key === " ") {
      if (e.repeat || isControl(e.target)) return;
      e.preventDefault();
      setHand(true);
      return;
    }
    if (isTyping(e.target) || e.altKey) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod) {
      if (e.key.toLowerCase() !== "z") return;
      e.preventDefault();
      dispatch({ type: e.shiftKey ? "redo" : "undo" });
      return;
    }
    const arrow = ARROWS[e.key];
    if (arrow && selected) {
      const step = e.shiftKey ? 1 : 0.1;
      update(selected.id, {
        x: clamp(snapTo(selected.x + arrow[0] * step, snapOn), 0, zone.width),
        y: clamp(snapTo(selected.y + arrow[1] * step, snapOn), 0, zone.length),
      });
    } else if ((e.key === "Delete" || e.key === "Backspace") && selected) {
      remove(selected);
    } else if (e.key === "Escape" && selectedId !== null) {
      setSelectedId(null);
    } else if (e.key === "q" || e.key === "Q") {
      camera("turnLeft");
    } else if (e.key === "e" || e.key === "E") {
      camera("turnRight");
    } else if (e.key === "+" || e.key === "=") {
      camera("zoomIn");
    } else if (e.key === "-" || e.key === "_") {
      camera("zoomOut");
    } else if (e.key === "?" || (e.key === "/" && e.shiftKey)) {
      setKeysOpen(true);
    } else if (e.key === "[") {
      setFocus(false);
      setLeftOpen((open) => !open || focus);
    } else if (e.key === "]") {
      setFocus(false);
      setRightOpen((open) => !open || focus);
    } else if (e.key === "f" || e.key === "F") {
      setFocus(!focus);
    } else return;
    e.preventDefault();
  });
  useEffect(() => {
    const down = (e: globalThis.KeyboardEvent) => onKey(e);
    const up = (e: globalThis.KeyboardEvent) => {
      if (e.key === " ") setHand(false);
    };
    const reset = () => setHand(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", reset);
    };
  }, []);

  const dims =
    zone.wallHeight > 0
      ? t("dims", {
          width: format.number(zone.width),
          length: format.number(zone.length),
          height: format.number(zone.wallHeight),
        })
      : t("dimsOpen", {
          width: format.number(zone.width),
          length: format.number(zone.length),
        });

  const others = zone.items.filter((item) => !isTable(item));
  // A selected decor item (picked in 3D) opens its group so it can be seen.
  const showOthers =
    othersOpen || others.some((item) => item.id === selectedId);
  const layerRow = (item: VenueItem) => (
    <button
      key={item.id}
      type="button"
      aria-pressed={item.id === selectedId}
      onClick={() => setSelectedId(item.id)}
      className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left transition-colors hover:bg-secondary aria-pressed:bg-foreground aria-pressed:text-background"
    >
      <ItemIcon path={ICON_PATHS[iconFor(item)]} anim={itemAnim(item)} />
      <span className="min-w-0 flex-1">{itemName(item)}</span>
      {item.kind === "table" && (
        <span className="text-[13px] whitespace-nowrap opacity-75">
          {t("seats", { count: item.seats })}
        </span>
      )}
    </button>
  );

  return (
    <main id="main" className="flex min-h-dvh flex-col xl:h-dvh">
      <header className="flex flex-col gap-2 border-b border-border px-6 pt-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="min-w-0 flex-[1_1_260px]">
            <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em]">
              {t("title")}
            </h1>
            <p className="mt-1 text-muted-foreground">
              {t("subtitle", {
                name: initial.name,
                zones: stats.zones,
                tables: stats.tables,
                seats: stats.seats,
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              role="status"
              className={cn(
                "text-sm whitespace-nowrap",
                state.dirty ? "text-warning" : "text-muted-foreground",
              )}
            >
              {state.dirty ? t("draft") : t("published")}
            </span>
            <button
              type="button"
              aria-label={t("undo")}
              title={t("undo")}
              disabled={!state.past.length}
              onClick={() => dispatch({ type: "undo" })}
              className={ICON_BUTTON}
            >
              <Undo2
                data-anim="turn-left"
                aria-hidden="true"
                className="size-[18px]"
                strokeWidth={1.7}
              />
            </button>
            <button
              type="button"
              aria-label={t("redo")}
              title={t("redo")}
              disabled={!state.future.length}
              onClick={() => dispatch({ type: "redo" })}
              className={ICON_BUTTON}
            >
              <Redo2
                data-anim="turn-right"
                aria-hidden="true"
                className="size-[18px]"
                strokeWidth={1.7}
              />
            </button>
            <button
              type="button"
              disabled={!state.dirty}
              onClick={publish}
              className="h-10 rounded-lg bg-primary px-4 font-medium whitespace-nowrap text-primary-foreground shadow-press transition-transform enabled:hover:-translate-y-px enabled:active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t("publish")}
            </button>
          </div>
        </div>
        <nav
          aria-label={t("zonesLabel")}
          className="flex flex-wrap items-center gap-x-6 gap-y-1"
        >
          {state.plan.zones.map((z) => (
            <button
              key={z.id}
              type="button"
              aria-pressed={z.id === zone.id}
              onClick={() => openZone(z.id)}
              className="relative h-11 px-0.5 font-medium whitespace-nowrap text-muted-foreground transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:scale-x-0 after:rounded after:bg-foreground after:transition-transform after:duration-200 hover:text-foreground aria-pressed:text-foreground aria-pressed:after:scale-x-100"
            >
              {zoneName(z)}{" "}
              <span className="font-mono text-[13px] text-muted-foreground">
                {t("size", {
                  width: format.number(z.width),
                  length: format.number(z.length),
                })}
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              const number =
                state.plan.zones.filter((z) => z.kind === "extra").length + 1;
              dispatch({ type: "addZone" });
              openZone(`zone-${state.plan.nextId}`);
              setRightTab("room");
              setRightOpen(true);
              setFocus(false);
              toast.flash(
                t("zoneAdded", { name: t("zones.extra", { number }) }),
              );
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-input px-2.5 font-medium whitespace-nowrap text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
          >
            <Plus
              data-anim="spin"
              aria-hidden="true"
              className="size-4"
              strokeWidth={1.8}
            />
            {t("addZone")}
          </button>
        </nav>
      </header>

      <div className="flex flex-col xl:min-h-0 xl:flex-1 xl:flex-row">
        <section
          aria-labelledby="library-title"
          className={cn(
            DRAWER,
            "order-2 xl:order-none xl:w-68 xl:justify-end",
            !showLeft && DRAWER_CLOSED,
          )}
        >
          <div
            className={cn(
              PANEL,
              DRAWER_BODY,
              "border-border xl:w-68 xl:border-r",
              !showLeft && "xl:-translate-x-6 xl:opacity-0",
            )}
          >
            <div className={PANEL_HEAD}>
              <h2 id="library-title" className={PANEL_TITLE}>
                {t("library")}
              </h2>
              <button
                type="button"
                aria-label={t("hideLibrary")}
                title={`${t("hideLibrary")} ([)`}
                onClick={() => setLeftOpen(false)}
                className={PANEL_TOGGLE}
              >
                <PanelLeftClose
                  data-anim="nudge-left"
                  aria-hidden="true"
                  className="size-[18px]"
                  strokeWidth={1.7}
                />
              </button>
            </div>
            <div
              role="group"
              aria-label={t("library")}
              className={cn(SEGMENT_GROUP, "flex w-full")}
            >
              <button
                type="button"
                aria-pressed={leftTab === "add"}
                onClick={() => setLeftTab("add")}
                className={cn(SEGMENT_BUTTON, PANEL_TAB)}
              >
                {t("addItems")}
              </button>
              <button
                type="button"
                aria-pressed={leftTab === "layers"}
                onClick={() => setLeftTab("layers")}
                className={cn(SEGMENT_BUTTON, PANEL_TAB)}
              >
                {t("inThisZone")}{" "}
                <span className="font-mono text-[13px] text-muted-foreground">
                  {zone.items.length}
                </span>
              </button>
            </div>

            {leftTab === "add" ? (
              <div key="add" className="enter-fade flex flex-col gap-4">
                <p className="text-sm text-muted-foreground">
                  {t("addHint", { zone: zoneName(zone) })}
                </p>
                {GROUPS.filter(
                  (group) => group.key === "tables" || addMore,
                ).map((group) => (
                  <div
                    key={group.key}
                    className="enter-fade flex flex-col gap-2"
                  >
                    <h2 className="text-[13px] font-medium text-muted-foreground">
                      {t(`groups.${group.key}`)}
                    </h2>
                    <div className="grid grid-cols-2 gap-2">
                      {group.items.map((key) => {
                        const entry = CATALOG.find((c) => c.key === key);
                        if (!entry) return null;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              const id = state.plan.nextId;
                              dispatch({
                                type: "add",
                                zoneId: zone.id,
                                draft: entry.draft,
                                snapOn,
                              });
                              setSelectedId(id);
                              toast.flash(
                                t("added", { item: t(`catalog.${key}.label`) }),
                              );
                            }}
                            className="flex min-h-26 flex-col items-start gap-1.5 rounded-[10px] border border-border bg-card p-2.5 text-left transition-[border-color,transform,box-shadow] duration-150 hover:-translate-y-px hover:border-foreground hover:shadow-[0_4px_12px_-6px_var(--shade)] active:scale-[.98]"
                          >
                            <span className="grid size-10 place-items-center rounded-[10px] bg-muted">
                              <ItemIcon
                                path={ICON_PATHS[entry.icon]}
                                anim={CATALOG_ANIM[key]}
                                className="size-[22px]"
                              />
                            </span>
                            <span className="leading-tight font-medium">
                              {t(`catalog.${key}.label`)}
                            </span>
                            <span className="text-[13px] leading-tight text-muted-foreground">
                              {t(`catalog.${key}.meta`)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <Disclosure
                  open={addMore}
                  onToggle={() => setAddMore(!addMore)}
                  label={addMore ? t("fewerItems") : t("moreItems")}
                  meta={t("moreItemsMeta")}
                />
              </div>
            ) : (
              <div key="layers" className="enter-fade flex flex-col gap-1">
                <button
                  type="button"
                  aria-pressed={selectedId === null}
                  onClick={() => {
                    setSelectedId(null);
                    setRightTab("room");
                  }}
                  className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left transition-colors hover:bg-secondary aria-pressed:bg-foreground aria-pressed:text-background"
                >
                  <ItemIcon path="M3 5h18v14H3z" anim="bob" />
                  <span className="flex-1 font-medium">{t("roomLayer")}</span>
                  <span className="font-mono text-[13px] opacity-75">
                    {t("size", {
                      width: format.number(zone.width),
                      length: format.number(zone.length),
                    })}
                  </span>
                </button>
                {zone.items.filter(isTable).map(layerRow)}
                {others.length > 0 && (
                  <>
                    <Disclosure
                      open={showOthers}
                      onToggle={() => setOthersOpen(!showOthers)}
                      label={t("otherItems")}
                      meta={t("otherItemsMeta", { count: others.length })}
                    />
                    {showOthers && (
                      <div className="enter-fade flex flex-col gap-1">
                        {others.map(layerRow)}
                      </div>
                    )}
                  </>
                )}
                <div
                  aria-label={t("shortcuts")}
                  className="mt-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-t border-border pt-3 text-[13px] text-muted-foreground"
                >
                  <span className="inline-flex items-center gap-1">
                    {["←", "↑", "→", "↓"].map((key) => (
                      <kbd key={key} className="kbd">
                        {key}
                      </kbd>
                    ))}{" "}
                    {t("move")}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="kbd">Del</kbd> {t("remove")}
                  </span>
                  <button
                    type="button"
                    onClick={() => setKeysOpen(true)}
                    className="inline-flex items-center gap-1 rounded underline-offset-2 hover:text-foreground hover:underline"
                  >
                    <kbd className="kbd">?</kbd> {t("keys.all")}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        <div className="relative isolate order-1 min-h-[460px] overflow-hidden bg-stage xl:order-none xl:min-h-0 xl:flex-1">
          <VenueScene
            hand={hand}
            onFocus={(id) => {
              const item = zone.items.find((i) => i.id === id);
              if (item) {
                setSelectedId(item.id);
                setCommand((c) => ({
                  kind: "focus",
                  x: item.x,
                  y: item.y,
                  n: (c?.n ?? 0) + 1,
                }));
              } else camera("fit");
            }}
            zone={zone}
            view={view}
            grid={grid}
            selectedId={selectedId}
            command={command}
            label={t("sceneLabel", { zone: zoneName(zone) })}
            onSelect={setSelectedId}
            onDragStart={() => {
              dragBefore.current = { plan: state.plan, moved: false };
            }}
            onDrag={(id, x, y) => {
              if (dragBefore.current) dragBefore.current.moved = true;
              dispatch({
                type: "drag",
                zoneId: zone.id,
                id,
                x: snapTo(x, snapOn),
                y: snapTo(y, snapOn),
              });
            }}
            onDragEnd={() => {
              const before = dragBefore.current;
              dragBefore.current = null;
              if (before?.moved)
                dispatch({ type: "dragEnd", before: before.plan });
            }}
          />

          <div className="pointer-events-none absolute inset-x-4 top-4 flex flex-wrap items-center gap-2">
            {!showLeft && (
              <button
                type="button"
                onClick={() => {
                  setFocus(false);
                  setLeftOpen(true);
                }}
                className={cn(CHIP, "enter-left hidden xl:inline-flex")}
              >
                <PanelLeftOpen
                  data-anim="nudge-right"
                  aria-hidden="true"
                  className="size-4"
                  strokeWidth={1.7}
                />
                {t("library")}
              </button>
            )}
            <div
              role="group"
              aria-label={t("viewLabel")}
              className={cn(SEGMENT_GROUP, "pointer-events-auto shadow-press")}
            >
              <button
                type="button"
                aria-pressed={view === "3d"}
                onClick={() => setView("3d")}
                className={SEGMENT_BUTTON}
              >
                {t("view3d")}
              </button>
              <button
                type="button"
                aria-pressed={view === "top"}
                onClick={() => setView("top")}
                className={SEGMENT_BUTTON}
              >
                {t("viewTop")}
              </button>
            </div>
            <span className="px-1 font-mono text-[13px] text-muted-foreground">
              {dims}
            </span>
            <span className="flex-1" />
            <button
              type="button"
              aria-pressed={grid}
              onClick={() => setGrid(!grid)}
              className={CHIP}
            >
              <Grid3x3
                data-anim="fold"
                aria-hidden="true"
                className="size-4"
                strokeWidth={1.7}
              />
              {t("room.grid")}
            </button>
            <button
              type="button"
              aria-pressed={snapOn}
              onClick={() => setSnapOn(!snapOn)}
              className={CHIP}
            >
              <Magnet
                data-anim="bob"
                aria-hidden="true"
                className="size-4"
                strokeWidth={1.7}
              />
              {t("room.snap")}
            </button>
            {!showRight && (
              <button
                type="button"
                onClick={() => {
                  setFocus(false);
                  setRightOpen(true);
                }}
                className={cn(CHIP, "enter-right hidden xl:inline-flex")}
              >
                <PanelRightOpen
                  data-anim="nudge-left"
                  aria-hidden="true"
                  className="size-4"
                  strokeWidth={1.7}
                />
                {selected ? itemName(selected) : t("details")}
              </button>
            )}
          </div>

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
            <div
              role="toolbar"
              aria-label={t("cameraLabel")}
              className={cn(
                FLOATING,
                "flex items-center gap-0.5 rounded-[14px] p-1",
              )}
            >
              {(
                [
                  ["turnLeft", RotateCcw, "turn-left"],
                  ["turnRight", RotateCw, "turn-right"],
                  null,
                  ["zoomOut", ZoomOut, "zoom-out"],
                  ["zoomIn", ZoomIn, "zoom-in"],
                  null,
                  ["fit", Scan, "zoom-in"],
                ] as const
              ).map((entry, i) => {
                if (!entry) {
                  return (
                    <span
                      key={`sep${i}`}
                      aria-hidden="true"
                      className="mx-1 h-6 w-px bg-border"
                    />
                  );
                }
                const [kind, Icon, anim] = entry;
                return (
                  <button
                    key={kind}
                    type="button"
                    aria-label={t(kind)}
                    title={t(kind)}
                    onClick={() => camera(kind)}
                    className={cn(ICON_BUTTON, "text-foreground")}
                  >
                    <Icon
                      data-anim={anim}
                      aria-hidden="true"
                      className="size-[18px]"
                      strokeWidth={1.7}
                    />
                  </button>
                );
              })}
              <span
                aria-hidden="true"
                className="mx-1 hidden h-6 w-px bg-border xl:block"
              />
              <button
                type="button"
                aria-label={focus ? t("unfocus") : t("focus")}
                title={`${focus ? t("unfocus") : t("focus")} (F)`}
                aria-pressed={focus}
                onClick={() => setFocus(!focus)}
                className={cn(ICON_BUTTON, "hidden text-foreground xl:grid")}
              >
                {focus ? (
                  <Minimize2
                    data-anim="zoom-out"
                    aria-hidden="true"
                    className="size-[18px]"
                    strokeWidth={1.7}
                  />
                ) : (
                  <Maximize2
                    data-anim="zoom-in"
                    aria-hidden="true"
                    className="size-[18px]"
                    strokeWidth={1.7}
                  />
                )}
              </button>
            </div>
          </div>

          <div
            role="status"
            aria-live="polite"
            className={cn(
              "pointer-events-none absolute bottom-20 left-1/2 rounded-[10px] bg-foreground px-4 py-2.5 font-medium whitespace-nowrap text-background shadow-lift transition-[opacity,translate] duration-200 ease-out",
              toast.message
                ? "-translate-x-1/2 translate-y-0 opacity-100"
                : "-translate-x-1/2 translate-y-3 opacity-0",
            )}
          >
            {toast.message}
          </div>
        </div>

        <section
          aria-labelledby="details-title"
          className={cn(
            DRAWER,
            "order-3 xl:order-none xl:w-80",
            !showRight && DRAWER_CLOSED,
          )}
        >
          <div
            className={cn(
              PANEL,
              DRAWER_BODY,
              "border-border pb-6 xl:w-80 xl:border-l",
              !showRight && "xl:translate-x-6 xl:opacity-0",
            )}
          >
            <div className={PANEL_HEAD}>
              <h2 id="details-title" className={PANEL_TITLE}>
                {t("details")}
              </h2>
              <button
                type="button"
                aria-label={t("hideDetails")}
                title={`${t("hideDetails")} (])`}
                onClick={() => setRightOpen(false)}
                className={PANEL_TOGGLE}
              >
                <PanelRightClose
                  data-anim="nudge-right"
                  aria-hidden="true"
                  className="size-[18px]"
                  strokeWidth={1.7}
                />
              </button>
            </div>
            {selected ? (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="-ml-2 inline-flex min-h-9 items-center gap-1.5 self-start rounded-lg px-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <ChevronLeft
                  data-anim="nudge-left"
                  aria-hidden="true"
                  className="size-4"
                  strokeWidth={1.8}
                />
                {t("backToSummary")}
              </button>
            ) : (
              <div
                role="group"
                aria-label={t("panelLabel")}
                className={cn(SEGMENT_GROUP, "flex w-full")}
              >
                <button
                  type="button"
                  aria-pressed={rightTab === "summary"}
                  onClick={() => setRightTab("summary")}
                  className={cn(SEGMENT_BUTTON, PANEL_TAB)}
                >
                  {t("summaryTab")}
                </button>
                <button
                  type="button"
                  aria-pressed={rightTab === "room"}
                  onClick={() => setRightTab("room")}
                  className={cn(SEGMENT_BUTTON, PANEL_TAB)}
                >
                  {t("roomTab")}
                </button>
              </div>
            )}

            {selected ? (
              <div
                key={selected.id}
                className="enter-right flex flex-col gap-5"
              >
                <ItemInspector
                  more={itemMore}
                  onMore={setItemMore}
                  item={selected}
                  name={itemName(selected)}
                  zone={zone}
                  onUpdate={(patch) => update(selected.id, patch)}
                  onDuplicate={() => {
                    const id = state.plan.nextId;
                    dispatch({
                      type: "duplicate",
                      zoneId: zone.id,
                      id: selected.id,
                      snapOn,
                    });
                    setSelectedId(id);
                  }}
                  onRemove={() => remove(selected)}
                />
              </div>
            ) : rightTab === "summary" ? (
              <VenueSummary
                plan={state.plan}
                dirty={state.dirty}
                zoneId={zone.id}
                zoneName={zoneName}
                onZone={(id) => openZone(id)}
                onShow={(id, itemId) => openZone(id, itemId)}
                onPublish={publish}
              />
            ) : (
              <div
                key={`room${zone.id}`}
                className="enter-fade flex flex-col gap-5"
              >
                <RoomInspector
                  zone={zone}
                  zoneName={zoneName(zone)}
                  onRoom={(patch) =>
                    dispatch({ type: "room", zoneId: zone.id, patch })
                  }
                />
              </div>
            )}
          </div>
        </section>
      </div>
      <KeysSheet open={keysOpen} onOpenChange={setKeysOpen} />
    </main>
  );
}

/** A quiet row that folds a group of rarely needed things away. */
function Disclosure({
  open,
  onToggle,
  label,
  meta,
}: {
  open: boolean;
  onToggle: () => void;
  label: string;
  meta: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="mt-1 flex min-h-12 w-full items-center gap-2.5 rounded-lg border border-dashed border-border px-2.5 py-2 text-left transition-colors hover:border-foreground hover:bg-secondary"
    >
      <span className="flex min-w-0 flex-1 flex-col leading-snug">
        <span className="font-medium">{label}</span>
        <span className="text-[13px] text-muted-foreground">{meta}</span>
      </span>
      <ChevronDown
        aria-hidden="true"
        className={cn(
          "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
          open && "rotate-180",
        )}
        strokeWidth={1.8}
      />
    </button>
  );
}

/** Keys shown as words, so they are translated. */
const KEY_NAMES = [
  "space",
  "drag",
  "rightDrag",
  "middleDrag",
  "doubleClick",
  "click",
];
const KEY_ROWS: { keys: string[][]; label: string }[][] = [
  [
    { keys: [["space", "drag"]], label: "pan" },
    { keys: [["rightDrag"], ["middleDrag"]], label: "panMouse" },
    { keys: [["doubleClick"]], label: "flyTo" },
    { keys: [["click"]], label: "deselectClick" },
  ],
  [
    { keys: [["←", "↑", "→", "↓"]], label: "move" },
    { keys: [["Shift", "←↑→↓"]], label: "moveFar" },
    { keys: [["Del"]], label: "remove" },
    { keys: [["Esc"]], label: "deselect" },
    { keys: [["Q"], ["E"]], label: "turnCamera" },
    { keys: [["+"], ["−"]], label: "zoom" },
    { keys: [["Ctrl/⌘", "Z"]], label: "undo" },
    { keys: [["Shift", "Ctrl/⌘", "Z"]], label: "redo" },
    { keys: [["["], ["]"]], label: "panels" },
    { keys: [["F"]], label: "focusMode" },
  ],
];

/** Every mouse and keyboard control of the builder, opened with "?". */
function KeysSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("venue.keys");
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="enter-fade fixed inset-0 z-50 bg-foreground/30" />
        <Dialog.Content className="enter-pop fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[min(100%-2rem,480px)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl bg-popover p-6 text-popover-foreground shadow-sheet ring-1 ring-border">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-lg font-semibold">
                {t("title")}
              </Dialog.Title>
              <Dialog.Description className="text-sm text-muted-foreground">
                {t("body")}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={t("close")}
              className={cn(ICON_BUTTON, "-mt-1 -mr-2")}
            >
              <X aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
            </Dialog.Close>
          </div>
          {KEY_ROWS.map((rows, i) => (
            <section key={i} className="flex flex-col gap-1">
              <h3 className="text-sm font-medium text-muted-foreground">
                {i === 0 ? t("mouse") : t("keyboard")}
              </h3>
              <dl>
                {rows.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-4 border-t border-border py-2 first:border-t-0"
                  >
                    <dt className="text-sm">{t(row.label)}</dt>
                    <dd className="flex shrink-0 flex-wrap justify-end gap-1.5">
                      {row.keys.map((combo, j) => (
                        <span
                          key={j}
                          className="inline-flex items-center gap-1"
                        >
                          {combo.map((key) => (
                            <kbd key={key} className="kbd">
                              {KEY_NAMES.includes(key)
                                ? t(`names.${key}`)
                                : key}
                            </kbd>
                          ))}
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
