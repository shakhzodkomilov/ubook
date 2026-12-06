import { describe, expect, test } from "bun:test";
import { validateEmail, validatePassword } from "./login-validation";

const EMAIL_REQUIRED = "Enter your email address.";
const EMAIL_INVALID = "Enter a valid email address, like name@restaurant.com.";
const PASSWORD_REQUIRED = "Enter your password.";

describe("validateEmail", () => {
  test("rejects empty and whitespace-only input", () => {
    expect(validateEmail("")).toBe(EMAIL_REQUIRED);
    expect(validateEmail("   ")).toBe(EMAIL_REQUIRED);
  });

  test("rejects malformed addresses", () => {
    for (const value of [
      "owner",
      "owner@",
      "@restaurant.com",
      "owner@restaurant",
      "own er@restaurant.com",
      "a@b@restaurant.com",
    ]) {
      expect(validateEmail(value)).toBe(EMAIL_INVALID);
    }
  });

  test("accepts valid addresses, ignoring surrounding whitespace", () => {
    for (const value of [
      "owner@restaurant.com",
      "  owner@restaurant.com  ",
      "first.last+tag@sub.restaurant.co.uz",
    ]) {
      expect(validateEmail(value)).toBeUndefined();
    }
  });
});

describe("validatePassword", () => {
  test("rejects an empty password", () => {
    expect(validatePassword("")).toBe(PASSWORD_REQUIRED);
  });

  test("accepts any non-empty value, including spaces and short values", () => {
    expect(validatePassword("a")).toBeUndefined();
    expect(validatePassword(" ")).toBeUndefined();
    expect(validatePassword("  spaced out  ")).toBeUndefined();
  });
});
