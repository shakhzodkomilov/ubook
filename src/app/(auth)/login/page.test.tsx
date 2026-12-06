import { screen, within } from "@testing-library/react";
import { expect, test } from "bun:test";

import { renderWithRouter } from "@/test/router";

import LoginPage, { metadata } from "./page";

test("renders one main landmark holding the brand headline and the only level-1 heading", () => {
  renderWithRouter(<LoginPage />);

  expect(screen.getAllByRole("main")).toHaveLength(1);
  const headings = screen.getAllByRole("heading", { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0].textContent).toBe("Welcome back!");
  expect(
    within(screen.getByRole("main")).getByText("Run a calmer service."),
  ).toBeTruthy();
});

test("titles the tab Sign in, which the root layout template turns into the full page title", () => {
  expect(metadata.title).toBe("Sign in");
});
