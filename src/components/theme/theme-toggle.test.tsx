import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test } from "bun:test";

import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from "@/lib/theme";

import { ThemeToggle } from "./theme-toggle";

const root = document.documentElement;
const realMatchMedia = window.matchMedia;

function systemPrefers(scheme: "light" | "dark") {
  window.matchMedia = ((query: string) => ({
    matches: query === "(prefers-color-scheme: dark)" && scheme === "dark",
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  localStorage.clear();
  delete root.dataset.theme;
  systemPrefers("light");
});

afterEach(() => {
  window.matchMedia = realMatchMedia;
});

test("offers system, light and dark as one radio group, system by default", () => {
  render(<ThemeToggle />);

  expect(screen.getByRole("group", { name: "Theme" })).toBeTruthy();
  const radios = screen.getAllByRole("radio");
  expect(radios.map((radio) => radio.getAttribute("value"))).toEqual([
    "system",
    "light",
    "dark",
  ]);
  expect(screen.getByRole("radio", { name: "System" })).toHaveProperty(
    "checked",
    true,
  );
});

test("choosing dark saves the choice and darkens the page", async () => {
  render(<ThemeToggle />);

  await userEvent.click(screen.getByRole("radio", { name: "Dark" }));

  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  expect(root.dataset.theme).toBe("dark");
  expect(screen.getByRole("radio", { name: "Dark" })).toHaveProperty(
    "checked",
    true,
  );
});

test("choosing system follows the operating system again", async () => {
  systemPrefers("dark");
  localStorage.setItem(THEME_STORAGE_KEY, "light");
  root.dataset.theme = "light";
  render(<ThemeToggle />);
  expect(screen.getByRole("radio", { name: "Light" })).toHaveProperty(
    "checked",
    true,
  );

  await userEvent.click(screen.getByRole("radio", { name: "System" }));

  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
  expect(root.dataset.theme).toBe("dark");
});

test("the light option draws a sun behind a horizon, the dark one a moon", () => {
  const { container } = render(<ThemeToggle />);

  const light = container.querySelector('[data-theme-option="light"]')!;
  const dark = container.querySelector('[data-theme-option="dark"]')!;
  expect(light.querySelector('[data-part="sun"]')).toBeTruthy();
  expect(light.querySelector('[data-part="rays"]')).toBeTruthy();
  expect(dark.querySelector('[data-part="moon"]')).toBeTruthy();
});

test("the head script applies the saved choice before React runs", () => {
  localStorage.setItem(THEME_STORAGE_KEY, "dark");
  act(() => new Function(THEME_INIT_SCRIPT)());
  expect(root.dataset.theme).toBe("dark");

  localStorage.setItem(THEME_STORAGE_KEY, "nonsense");
  act(() => new Function(THEME_INIT_SCRIPT)());
  expect(root.dataset.theme).toBe("light");
});
