"use client";

import {
  ChevronDown,
  Copy,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { FLOORS, FURNITURE_COLORS, WALL_COLORS } from "@/lib/venue/catalog";
import { MAX_SEATS, MIN_SEATS, shapeSize } from "@/lib/venue/layout";
import type { ItemPatch, RoomPatch } from "@/lib/venue/reducer";
import type {
  FloorMaterial,
  LightTone,
  TableItem,
  TableShape,
  VenueItem,
  Zone,
} from "@/lib/venue/types";
import { cn } from "@/lib/utils";

import {
  GHOST_BUTTON,
  ICON_BUTTON,
  NumberField,
  Segmented,
  SwatchPicker,
  TextField,
} from "./fields";

const DIVIDER = "border-t border-border pt-3";

export function PanelHeading({
  title,
  subtitle,
  onClose,
  closeLabel,
}: {
  title: string;
  subtitle: string;
  onClose?: () => void;
  closeLabel?: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
      {onClose && (
        <button
          type="button"
          aria-label={closeLabel}
          title={closeLabel}
          onClick={onClose}
          className={ICON_BUTTON}
        >
          <X aria-hidden="true" className="size-[18px]" strokeWidth={1.7} />
        </button>
      )}
    </div>
  );
}

export function RoomInspector({
  zone,
  zoneName,
  onRoom,
}: {
  zone: Zone;
  zoneName: string;
  onRoom: (patch: RoomPatch) => void;
}) {
  const t = useTranslations("venue.room");
  const tVenue = useTranslations("venue");
  return (
    <>
      <TextField
        key={`name${zone.id}${zoneName}`}
        label={tVenue("zoneName")}
        value={zoneName}
        maxLength={32}
        onCommit={(name) => onRoom({ name })}
      />
      <div className="grid grid-cols-3 gap-2">
        <NumberField
          key={`w${zone.id}${zone.width}`}
          label={t("width")}
          value={zone.width}
          step={0.5}
          min={2}
          max={40}
          onCommit={(width) => onRoom({ width })}
        />
        <NumberField
          key={`l${zone.id}${zone.length}`}
          label={t("length")}
          value={zone.length}
          step={0.5}
          min={2}
          max={40}
          onCommit={(length) => onRoom({ length })}
        />
        <NumberField
          key={`h${zone.id}${zone.wallHeight}`}
          label={t("walls")}
          value={zone.wallHeight}
          step={0.1}
          min={0}
          max={6}
          onCommit={(wallHeight) => onRoom({ wallHeight })}
        />
      </div>
      <div
        role="group"
        aria-labelledby="floor-label"
        className="flex flex-col gap-2"
      >
        <span id="floor-label" className="text-sm text-muted-foreground">
          {t("floor")}:{" "}
          <span className="text-foreground">{t(`floors.${zone.floor}`)}</span>
        </span>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(FLOORS) as FloorMaterial[]).map((floor) => (
            <button
              key={floor}
              type="button"
              aria-label={t(`floors.${floor}`)}
              title={t(`floors.${floor}`)}
              aria-pressed={zone.floor === floor}
              onClick={() => onRoom({ floor })}
              className="size-11 rounded-lg border border-border aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-foreground"
              style={{ background: FLOORS[floor].swatch }}
            />
          ))}
        </div>
      </div>
      <SwatchPicker
        label={t("wallColor")}
        customLabel={t("custom")}
        colors={WALL_COLORS}
        value={zone.wallColor}
        onPick={(wallColor) => onRoom({ wallColor })}
      />
    </>
  );
}

export function ItemInspector({
  item,
  name,
  zone,
  onUpdate,
  onDuplicate,
  onRemove,
  onClose,
  more,
  onMore,
}: {
  item: VenueItem;
  name: string;
  zone: Zone;
  onUpdate: (patch: ItemPatch) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onClose?: () => void;
  /** "More settings" is open. Kept by the caller so it stays open from item to item. */
  more: boolean;
  onMore: (open: boolean) => void;
}) {
  const t = useTranslations("venue.item");
  const table = item.kind === "table" ? item : null;
  const round = table?.shape === "round";
  const hasDepth = !round && item.kind !== "lamp" && item.kind !== "plant";
  const subtitle = table
    ? table.bookable
      ? t("bookableShort")
      : t("staffOnly")
    : t("decor");
  const colorLabel = table
    ? t("tableColor")
    : item.kind === "lamp"
      ? t("shadeColor")
      : item.kind === "plant"
        ? t("leafColor")
        : t("color");
  const turn = (by: number) => onUpdate({ rot: (item.rot + by) % 360 });

  return (
    <>
      <PanelHeading
        title={name}
        subtitle={subtitle}
        onClose={onClose}
        closeLabel={t("close")}
      />

      {table && (
        <>
          <TextField
            key={`n${table.id}${table.label}`}
            label={t("tableNumber")}
            value={table.label}
            maxLength={6}
            onCommit={(label) => onUpdate({ label })}
          />
          <Segmented<TableShape>
            label={t("shape")}
            value={table.shape}
            options={(["round", "square", "long"] as const).map((shape) => ({
              value: shape,
              label: t(`shapes.${shape}`),
            }))}
            onChange={(shape) =>
              onUpdate({ shape, ...shapeSize(shape, table.seats) })
            }
          />
          <SeatStepper table={table} onUpdate={onUpdate} />
        </>
      )}

      {table && (
        <label className="flex cursor-pointer items-start gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={table.bookable}
            onChange={(e) => onUpdate({ bookable: e.target.checked })}
            className="mt-0.5 size-[18px] accent-foreground"
          />
          {t("bookable")}
        </label>
      )}

      <div className="flex items-center justify-between gap-3">
        <span>{t("turnShort")}</span>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label={t("turnLeft")}
            title={t("turnLeft")}
            onClick={() => turn(-15)}
            className={cn(GHOST_BUTTON, "w-11 px-0")}
          >
            <RotateCcw
              aria-hidden="true"
              className="size-4"
              strokeWidth={1.7}
            />
          </button>
          <button
            type="button"
            aria-label={t("turnRight")}
            title={t("turnRight")}
            onClick={() => turn(15)}
            className={cn(GHOST_BUTTON, "w-11 px-0")}
          >
            <RotateCw aria-hidden="true" className="size-4" strokeWidth={1.7} />
          </button>
        </div>
      </div>

      {item.kind === "lamp" && (
        <Segmented<LightTone>
          label={t("light")}
          value={item.light}
          options={(["warm", "neutral", "cool"] as const).map((tone) => ({
            value: tone,
            label: t(`lights.${tone}`),
          }))}
          onChange={(light) => onUpdate({ light })}
        />
      )}

      {!table && (
        <SwatchPicker
          label={colorLabel}
          customLabel={t("custom")}
          colors={FURNITURE_COLORS}
          value={item.color}
          onPick={(color) => onUpdate({ color })}
        />
      )}

      <div className={DIVIDER}>
        <button
          type="button"
          aria-expanded={more}
          aria-controls={`more-${item.id}`}
          onClick={() => onMore(!more)}
          className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-2 rounded-lg px-2 py-2 text-left transition-colors hover:bg-secondary"
        >
          <span className="flex min-w-0 flex-1 flex-col leading-snug">
            <span className="font-medium">{t("moreSettings")}</span>
            <span className="text-sm text-muted-foreground">
              {table ? t("moreTable") : t("moreDecor")}
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
              more && "rotate-180",
            )}
            strokeWidth={1.8}
          />
        </button>
      </div>
      {more && (
        <div id={`more-${item.id}`} className="enter-fade flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-2">
            <NumberField
              key={`w${item.id}${item.w}`}
              label={round ? t("diameter") : t("width")}
              value={item.w}
              step={0.1}
              min={0.1}
              max={12}
              onCommit={(w) => onUpdate(round ? { w, d: w } : { w })}
            />
            {hasDepth && (
              <NumberField
                key={`d${item.id}${item.d}`}
                label={t("depth")}
                value={item.d}
                step={0.1}
                min={0.05}
                max={6}
                onCommit={(d) => onUpdate({ d })}
              />
            )}
            <NumberField
              key={`x${item.id}${item.x}`}
              label={t("fromLeft")}
              value={item.x}
              step={0.1}
              min={0}
              max={zone.width}
              onCommit={(x) => onUpdate({ x })}
            />
            <NumberField
              key={`y${item.id}${item.y}`}
              label={t("fromBack")}
              value={item.y}
              step={0.1}
              min={0}
              max={zone.length}
              onCommit={(y) => onUpdate({ y })}
            />
          </div>
          <NumberField
            key={`r${item.id}${item.rot}`}
            label={t("turn")}
            value={Math.round(item.rot)}
            step={15}
            onCommit={(rot) => onUpdate({ rot: rot % 360 })}
          />
          {table && (
            <>
              <SwatchPicker
                label={colorLabel}
                customLabel={t("custom")}
                colors={FURNITURE_COLORS}
                value={item.color}
                onPick={(color) => onUpdate({ color })}
              />

              <SwatchPicker
                label={t("chairColor")}
                customLabel={t("custom")}
                colors={FURNITURE_COLORS}
                value={table.chairColor}
                onPick={(chairColor) => onUpdate({ chairColor })}
              />
            </>
          )}
        </div>
      )}

      <div className={cn(DIVIDER, "flex flex-wrap gap-2")}>
        <button type="button" onClick={onDuplicate} className={GHOST_BUTTON}>
          <Copy aria-hidden="true" className="size-4" strokeWidth={1.7} />
          {t("duplicate")}
        </button>
        <button
          type="button"
          onClick={onRemove}
          className={cn(
            GHOST_BUTTON,
            "text-destructive hover:border-destructive",
          )}
        >
          <Trash2 aria-hidden="true" className="size-4" strokeWidth={1.7} />
          {t("delete")}
        </button>
      </div>
    </>
  );
}

function SeatStepper({
  table,
  onUpdate,
}: {
  table: TableItem;
  onUpdate: (patch: ItemPatch) => void;
}) {
  const t = useTranslations("venue.item");
  return (
    <div className="flex items-center justify-between gap-3">
      <span id={`seats-${table.id}`}>{t("seats")}</span>
      <div
        role="group"
        aria-labelledby={`seats-${table.id}`}
        className="flex items-center gap-1 rounded-lg border border-input px-0.5"
      >
        <button
          type="button"
          aria-label={t("fewer")}
          disabled={table.seats <= MIN_SEATS}
          onClick={() => onUpdate({ seats: table.seats - 1 })}
          className={cn(ICON_BUTTON, "size-9")}
        >
          <Minus aria-hidden="true" className="size-4" strokeWidth={1.8} />
        </button>
        <output
          aria-live="polite"
          className="min-w-7 text-center font-mono font-medium tabular-nums"
        >
          {table.seats}
        </output>
        <button
          type="button"
          aria-label={t("more")}
          disabled={table.seats >= MAX_SEATS}
          onClick={() => onUpdate({ seats: table.seats + 1 })}
          className={cn(ICON_BUTTON, "size-9")}
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}
