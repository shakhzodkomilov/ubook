import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, mock, test } from "bun:test";

test("clicking a rendered button calls its onClick handler once", async () => {
  const handler = mock();

  render(<button onClick={handler}>Go</button>);
  await userEvent.click(screen.getByRole("button", { name: "Go" }));

  expect(handler).toHaveBeenCalledTimes(1);
});
