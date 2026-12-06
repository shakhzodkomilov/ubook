import { render, screen } from "@testing-library/react";
import { expect, test } from "bun:test";

import { Label } from "./label";

test("Label with htmlFor names the input with the matching id", () => {
  render(
    <>
      <Label htmlFor="x">Email</Label>
      <input id="x" />
    </>,
  );

  const input = screen.getByLabelText("Email");
  expect(input.id).toBe("x");
});
