"use client";

import { Plus } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export const SEGMENT_GROUP =
  "inline-flex gap-0.5 rounded-[10px] bg-secondary p-1";
export const SEGMENT_BUTTON =
  "min-h-8 rounded-md px-3 font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-press";
export const GHOST_BUTTON =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3.5 font-medium whitespace-nowrap transition-colors hover:border-foreground disabled:cursor-not-allowed disabled:opacity-40";
export const ICON_BUTTON =
  "grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

const INPUT =
  "h-10 w-full min-w-0 rounded-lg border border-input bg-card px-2.5 text-sm text-foreground transition-[border-color] hover:border-foreground focus-visible:border-foreground";

/**
 * A number typed freely and saved on Enter or when the field loses focus, so
 * half-typed values like "1." never reach the plan. Re-mount with a `key`
 * when the saved value changes elsewhere.
 */
export function NumberField({
  label,
  value,
  step,
  min,
  max,
  onCommit,
}: {
  label: string;
  value: number;
  step: number;
  min?: number;
  max?: number;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const commit = () => {
    const parsed = Number.parseFloat(draft.replace(",", "."));
    if (Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }
    const bounded = Math.min(
      max ?? Infinity,
      Math.max(min ?? -Infinity, parsed),
    );
    setDraft(String(bounded));
    if (bounded !== value) onCommit(bounded);
  };
  return (
    <label className="flex min-w-0 flex-col gap-1 text-sm text-muted-foreground">
      {label}
      <input
        type="number"
        inputMode="decimal"
        step={step}
        min={min}
        max={max}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
        className={cn(INPUT, "font-mono tabular-nums")}
      />
    </label>
  );
}

export function TextField({
  label,
  value,
  maxLength,
  onCommit,
}: {
  label: string;
  value: string;
  maxLength: number;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const commit = () => {
    const trimmed = draft.trim();
    if (!trimmed) setDraft(value);
    else if (trimmed !== value) onCommit(trimmed);
  };
  return (
    <label className="flex flex-col gap-1 text-sm text-muted-foreground">
      {label}
      <input
        type="text"
        maxLength={maxLength}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
        className={INPUT}
      />
    </label>
  );
}

/** Colour swatches plus a native picker for any other colour. */
export function SwatchPicker({
  label,
  customLabel,
  colors,
  value,
  onPick,
}: {
  label: string;
  customLabel: string;
  colors: string[];
  value: string;
  onPick: (color: string) => void;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
      <span id={id} className="text-sm text-muted-foreground">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {colors.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={color}
            title={color}
            aria-pressed={value.toLowerCase() === color}
            onClick={() => onPick(color)}
            className="size-8 rounded-lg border border-border aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-foreground"
            style={{ background: color }}
          />
        ))}
        <label
          title={customLabel}
          className="relative grid size-8 cursor-pointer place-items-center overflow-hidden rounded-lg border border-border bg-card has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={1.8} />
          <input
            type="color"
            aria-label={customLabel}
            value={value}
            onChange={(e) => onPick(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <div
        role="group"
        aria-label={label}
        className={cn(SEGMENT_GROUP, "flex w-full")}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(SEGMENT_BUTTON, "min-w-0 flex-auto px-2 text-sm")}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ItemIcon({
  path,
  anim,
  className,
}: {
  path: string;
  /** How the icon moves when its button is hovered; see globals.css. */
  anim?: string;
  className?: string;
}) {
  return (
    <svg
      data-anim={anim}
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-[18px] shrink-0", className)}
    >
      <path d={path} />
    </svg>
  );
}
