import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter } from "next/navigation";
import { expect, test } from "bun:test";

import { renderWithRouter } from "./router";

function GoToX() {
  const router = useRouter();
  return <button onClick={() => router.push("/x")}>Go</button>;
}

function SwapToY() {
  const router = useRouter();
  return <button onClick={() => router.replace("/y")}>Swap</button>;
}

function GoToY() {
  const router = useRouter();
  return <button onClick={() => router.push("/y")}>Go to y</button>;
}

test("useRouter().push in a rendered component is recorded in router.pushed", async () => {
  const { router } = renderWithRouter(<GoToX />);

  await userEvent.click(screen.getByRole("button", { name: "Go" }));

  expect(router.pushed).toEqual(["/x"]);
});

test("useRouter().replace in a rendered component is recorded in router.pushed", async () => {
  const { router } = renderWithRouter(<SwapToY />);

  await userEvent.click(screen.getByRole("button", { name: "Swap" }));

  expect(router.pushed).toEqual(["/y"]);
});

test("rerender keeps the router context so the new tree can push", async () => {
  const { router, rerender } = renderWithRouter(<GoToX />);

  rerender(<GoToY />);
  await userEvent.click(screen.getByRole("button", { name: "Go to y" }));

  expect(router.pushed).toEqual(["/y"]);
});

test("first of two sequential renders sees only its own element", () => {
  renderWithRouter(<div data-testid="only" />);

  expect(screen.getAllByTestId("only")).toHaveLength(1);
});

test("second of two sequential renders sees only its own element", () => {
  renderWithRouter(<div data-testid="only" />);

  expect(screen.getAllByTestId("only")).toHaveLength(1);
});
