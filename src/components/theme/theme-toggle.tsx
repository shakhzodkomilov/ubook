"use client";

import { cn } from "cn";
import { Monitor } from "lucide-react";
import { useSyncExternalStore } from "react";

import type { ThemeChoice } from "@/lib/theme";

import { readChoice, setChoice, subscribe } from "./theme-store";

/** A sun behind a horizon line: it rises and its rays open when chosen. */
function SunriseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
      <defs>
        <clipPath id="theme-sky">
          <rect x="0" y="0" width="24" height="18" />
        </clipPath>
      </defs>
      <g
        data-part="rays"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        {/* Five rays around the sun's center (12, 15), all above the horizon. */}
        <path d="M12 8.5V6M16.6 10.4l1.8-1.8M7.4 10.4 5.6 8.6M18.5 15H21M5.5 15H3" />
      </g>
      <g clipPath="url(#theme-sky)">
        <circle
          data-part="sun"
          cx="12"
          cy="15"
          r="4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </g>
      <path
        d="M2 18h20"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** A crescent with a star: it swings in from below when chosen. */
function MoonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-[18px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        data-part="moon"
        d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z"
      />
      <path data-part="star" d="M17 3.5v3M15.5 5h3" />
    </svg>
  );
}

const OPTIONS: { value: ThemeChoice; icon: React.ReactNode }[] = [
  {
    value: "system",
    icon: (
      <Monitor className="size-[18px]" strokeWidth={1.5} aria-hidden="true" />
    ),
  },
  { value: "light", icon: <SunriseIcon /> },
  { value: "dark", icon: <MoonIcon /> },
];

/**
 * System, light or dark. A groove with a card riding to the chosen stop;
 * native radios, so arrow keys move between the stops.
 */
export type ThemeToggleLabels = Record<ThemeChoice | "theme", string>;

const ENGLISH_LABELS: ThemeToggleLabels = {
  theme: "Theme",
  system: "System",
  light: "Light",
  dark: "Dark",
};

export function ThemeToggle({
  className = "",
  labels = ENGLISH_LABELS,
}: {
  className?: string;
  /** Screen reader names; English unless the page passes translations. */
  labels?: ThemeToggleLabels;
}) {
  const choice = useSyncExternalStore(subscribe, readChoice, () => "system");
  const index = OPTIONS.findIndex((option) => option.value === choice);

  return (
    <fieldset
      data-slot="theme-toggle"
      className={cn(
        "relative inline-grid w-max grid-cols-[repeat(3,2.25rem)] rounded-lg bg-secondary p-1 shadow-groove",
        className,
      )}
    >
      <legend className="sr-only">{labels.theme}</legend>
      <span
        aria-hidden="true"
        style={{ transform: `translateX(${index * 100}%)` }}
        className="absolute top-1 left-1 size-9 rounded-md bg-card shadow-press transition-transform duration-300 ease-out"
      />
      {OPTIONS.map((option) => (
        <label
          key={option.value}
          data-theme-option={option.value}
          className="relative grid size-9 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground has-checked:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring has-focus-visible:outline-solid"
        >
          <input
            type="radio"
            name="theme"
            value={option.value}
            checked={choice === option.value}
            onChange={() => setChoice(option.value)}
            className="peer sr-only"
          />
          <span className="sr-only">{labels[option.value]}</span>
          {option.icon}
        </label>
      ))}
    </fieldset>
  );
}
