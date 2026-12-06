import { describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import en from "../../messages/en.json";
import ru from "../../messages/ru.json";
import uz from "../../messages/uz.json";
import { proxy } from "../proxy";
import { LOCALE_COOKIE, negotiateLocale } from "./config";

describe("negotiateLocale", () => {
  test.each([
    ["ru-RU,ru;q=0.9,en-US;q=0.8", "ru"],
    ["en-US,en;q=0.9", "en"],
    ["uz-Latn-UZ,uz;q=0.9,ru;q=0.8", "uz"],
    ["de-DE,de;q=0.9,ru;q=0.7", "ru"],
    ["fr;q=0.2,uz;q=0.6,ru;q=0.5", "uz"],
    ["de-DE,fr", "en"],
    ["", "en"],
    ["ru;q=0,en", "en"],
  ])("%p picks %p", (header, expected) => {
    expect(negotiateLocale(header)).toBe(expected as "en");
  });

  test("falls back to English with no header", () => {
    expect(negotiateLocale(null)).toBe("en");
  });
});

describe("proxy", () => {
  test("remembers the browser's language in a cookie on the first visit", () => {
    const request = new NextRequest("http://localhost/dashboard", {
      headers: { "accept-language": "ru-RU,ru;q=0.9" },
    });
    const response = proxy(request);
    expect(response.cookies.get(LOCALE_COOKIE)?.value).toBe("ru");
  });

  test("keeps the language already chosen in the switcher", () => {
    const request = new NextRequest("http://localhost/dashboard", {
      headers: { "accept-language": "ru-RU" },
    });
    request.cookies.set(LOCALE_COOKIE, "uz");
    expect(proxy(request).cookies.get(LOCALE_COOKIE)).toBeUndefined();
  });
});

function values(messages: Record<string, unknown>): string[] {
  return Object.values(messages).flatMap((value) =>
    typeof value === "object" && value !== null
      ? values(value as Record<string, unknown>)
      : [String(value)],
  );
}

function keys(messages: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === "object" && value !== null
      ? keys(value as Record<string, unknown>, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

describe("messages", () => {
  test("Russian and Uzbek have exactly the English keys", () => {
    const english = keys(en).sort();
    expect(keys(ru).sort()).toEqual(english);
    expect(keys(uz).sort()).toEqual(english);
  });

  test("Uzbek uses the new Latin letters, not the old apostrophe pairs", () => {
    // Placeholders like {share} and tags like <b> are code, not Uzbek.
    const text = values(uz)
      .join("\n")
      .replace(/\{[^{}]*\}|<\/?\w+>/g, "");
    expect(text).not.toMatch(/[oOgG]['ʻ‘]/);
    expect(text).not.toMatch(/\b(sh|ch|Sh|Ch)/);
  });
});
