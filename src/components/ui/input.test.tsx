import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { expect, test } from "bun:test";

import { Input } from "./input";

test("Input forwards ref, aria-invalid, name and type to the native input", () => {
  const ref = createRef<HTMLInputElement>();

  render(
    <Input
      ref={ref}
      aria-invalid
      name="email"
      type="email"
      aria-label="Email"
    />,
  );

  const input = screen.getByLabelText<HTMLInputElement>("Email");
  expect(ref.current).toBe(input);
  expect(input.tagName).toBe("INPUT");
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(input.getAttribute("name")).toBe("email");
  expect(input.getAttribute("type")).toBe("email");
});

test("Input merges a passed className with its own classes", () => {
  render(<Input className="pr-12" aria-label="Email" />);

  const input = screen.getByLabelText("Email");
  expect(input.classList.contains("pr-12")).toBe(true);
  expect(input.classList.contains("rounded-xl")).toBe(true);
  expect(input.classList.contains("border-2")).toBe(true);
});
