import { render, screen } from "@testing-library/react";
import { expect, test } from "bun:test";

import { BrandPanel } from "./brand-panel";

test("states what the product does in a headline and one supporting line", () => {
  render(<BrandPanel />);

  expect(screen.getByText("Run a calmer service.")).toBeTruthy();
  expect(
    screen.getByText("Floor, bookings and guest reviews, in one place."),
  ).toBeTruthy();
});

test("hides the decorative characters from assistive technology and adds no heading or list", () => {
  const { container } = render(<BrandPanel />);

  const illustration = container.querySelector('[data-slot="illustration"]');
  expect(illustration?.getAttribute("aria-hidden")).toBe("true");
  expect(screen.queryAllByRole("heading")).toHaveLength(0);
  expect(screen.queryAllByRole("list")).toHaveLength(0);
});

test("is hidden on small screens so the form fits without scrolling", () => {
  const { container } = render(<BrandPanel />);

  const panel = container.firstElementChild;
  expect(panel?.classList.contains("hidden")).toBe(true);
  expect(panel?.classList.contains("lg:flex")).toBe(true);
});
