import { render } from "@testing-library/react";
import { expect, test } from "bun:test";

import { LoginSplash } from "./login-splash";

test("the splash is decorative, never blocks a click and only shows when motion is allowed", () => {
  const { container } = render(<LoginSplash />);

  const splash = container.querySelector('[data-slot="splash"]')!;
  expect(splash.getAttribute("aria-hidden")).toBe("true");
  expect(splash.classList.contains("pointer-events-none")).toBe(true);
  expect(splash.classList.contains("hidden")).toBe(true);
  expect(splash.classList.contains("motion-safe:grid")).toBe(true);
  expect(splash.classList.contains("motion-safe:animate-splash-out")).toBe(
    true,
  );
});
