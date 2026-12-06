import { expect, test } from "bun:test";

import Home from "@/app/page";

function thrownBy(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error("expected the function to throw, but it returned");
}

test("the root page redirects visitors to the login page", () => {
  const error = thrownBy(() => Home()) as { digest?: string };

  expect(error.digest).toStartWith("NEXT_REDIRECT;");
  expect(error.digest).toContain(";/login;");
});
