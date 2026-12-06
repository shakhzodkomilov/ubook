import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// These tests read the stylesheet as text and parse it. Tailwind and the
// browser are not available under bun test, so the contract checked here is
// the token values and the shape of the blocks that consume them.
const css = readFileSync(join(import.meta.dir, "globals.css"), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

/** Body of the first `header { ... }` block found in `source`. */
function block(source: string, header: string): string {
  const escaped = header
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/,\s*/g, ",\\s*"); // selector lists may be wrapped over lines
  const match = new RegExp(`${escaped}\\s*\\{`).exec(source);
  if (!match) throw new Error(`No "${header}" block found`);

  const start = match.index + match[0].length;
  let depth = 1;
  for (let i = start; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0) return source.slice(start, i);
  }
  throw new Error(`Unclosed "${header}" block`);
}

/** Every `name: value;` declaration in `body`, keyed by name. */
function declarations(body: string): Record<string, string> {
  const found: Record<string, string> = {};
  for (const [, name, value] of body.matchAll(/([\w-]+)\s*:\s*([^;{}]+);/g)) {
    found[name] = value.trim();
  }
  return found;
}

type Rgb = [number, number, number];

function toRgb(hex: string): Rgb {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) {
    throw new Error(`Expected a 6-digit hex color, got "${hex}"`);
  }
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

/** Relative luminance as defined by WCAG 2.x. */
function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastOfRgb(a: Rgb, b: Rgb): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

/** WCAG contrast ratio between two hex colors. */
function contrast(a: string, b: string): number {
  return contrastOfRgb(toRgb(a), toRgb(b));
}

/** `fg` painted at `alpha` opacity over an opaque `bg`. */
function over(fg: string, bg: string, alpha: number): Rgb {
  const top = toRgb(fg);
  const bottom = toRgb(bg);
  return top.map((c, i) =>
    Math.round(c * alpha + bottom[i] * (1 - alpha)),
  ) as Rgb;
}

/** The subset of `all` named by the keys of `expected`. */
function pick(
  all: Record<string, string>,
  expected: Record<string, string>,
): Record<string, string> {
  return Object.fromEntries(Object.keys(expected).map((k) => [k, all[k]]));
}

const lightTokens = () => declarations(block(css, ":root"));
const darkTokens = () => declarations(block(css, ':root[data-theme="dark"]'));

test("light mode is ink on warm grey paper, with an ink primary", () => {
  const expected = {
    "--background": "#f8f4f1",
    "--foreground": "#1d1614",
    "--card": "#fdfbf8",
    "--muted-foreground": "#615955",
    "--border": "#d9d3cf",
    "--primary": "#1d1614",
    "--primary-foreground": "#fdfbf8",
    "--ring": "#1d1614",
    "--success": "#21763c",
  };

  expect(pick(lightTokens(), expected)).toEqual(expected);
});

test("dark mode is paper on warm near-black, with a paper primary", () => {
  const expected = {
    "--background": "#120e0c",
    "--foreground": "#f1eeea",
    "--card": "#1b1614",
    "--muted-foreground": "#aba39e",
    "--border": "#322c29",
    "--primary": "#f1eeea",
    "--primary-foreground": "#120e0c",
    "--ring": "#f1eeea",
    "--success": "#69c27e",
  };

  expect(pick(darkTokens(), expected)).toEqual(expected);
});

test("the input border is the muted ink in each mode", () => {
  expect(lightTokens()["--input"]).toBe(lightTokens()["--muted-foreground"]);
  expect(darkTokens()["--input"]).toBe("#8c847f");
});

test("the character colors: blue arch, ink block, dark face ink and light sclera", () => {
  expect(
    pick(lightTokens(), {
      "--arch": "",
      "--ink": "",
      "--face": "",
      "--sclera": "",
    }),
  ).toEqual({
    "--arch": "#2b4a9a",
    "--ink": "#1d1614",
    "--face": "#1d1614",
    "--sclera": "#fdfbf8",
  });
  expect(
    pick(darkTokens(), {
      "--arch": "",
      "--ink": "",
      "--face": "",
      "--sclera": "",
    }),
  ).toEqual({
    "--arch": "#b7cdf0",
    "--ink": "#534b48",
    "--face": "#1d1614",
    "--sclera": "#fdfbf8",
  });
});

test("both modes use the same periwinkle, sky and sage ribbon colors", () => {
  const expected = {
    "--periwinkle": "#7f98e6",
    "--sky": "#b7cdf0",
    "--sage": "#7fb8a6",
  };

  expect(pick(lightTokens(), expected)).toEqual(expected);
  expect(pick({ ...lightTokens(), ...darkTokens() }, expected)).toEqual(
    expected,
  );
});

const modes: [string, () => Record<string, string>][] = [
  ["light", lightTokens],
  ["dark", darkTokens],
];

test.each(modes)("%s mode defines the semantic tokens", (_mode, tokens) => {
  const required = [
    "--brand",
    "--brand-foreground",
    "--destructive",
    "--input",
    "--ring",
    "--secondary",
    "--muted",
    "--accent",
  ];
  const defined = Object.keys(tokens());

  expect(required.filter((name) => !defined.includes(name))).toEqual([]);
});

test("brand is the same ink board with paper text in both modes", () => {
  const expected = { "--brand": "#1f1917", "--brand-foreground": "#f6f3ef" };

  expect(pick(lightTokens(), expected)).toEqual(expected);
  expect(pick(darkTokens(), expected)).toEqual(expected);
});

describe.each(modes)("%s mode contrast", (_mode, tokens) => {
  test.each([
    ["--foreground", "--background"],
    ["--muted-foreground", "--background"],
    ["--muted-foreground", "--card"],
    ["--primary-foreground", "--primary"],
    ["--primary", "--card"],
    ["--destructive", "--card"],
    ["--destructive", "--background"],
    ["--brand-foreground", "--brand"],
  ])("%s on %s reads as body text (4.5:1)", (fg, bg) => {
    expect(contrast(tokens()[fg], tokens()[bg])).toBeGreaterThanOrEqual(4.5);
  });

  test("brand-foreground at 85% opacity on brand reads as body text", () => {
    const { "--brand": brand, "--brand-foreground": label } = tokens();

    expect(
      contrastOfRgb(over(label, brand, 0.85), toRgb(brand)),
    ).toBeGreaterThanOrEqual(4.5);
  });

  test("input border on card is visible as a control edge (3:1)", () => {
    expect(
      contrast(tokens()["--input"], tokens()["--card"]),
    ).toBeGreaterThanOrEqual(3);
  });
});

test("dark mode is not driven by a .dark class or by the media query alone", () => {
  expect(css).not.toMatch(/\.dark\b/);
  expect(css).not.toMatch(/prefers-color-scheme/);
});

test("the dark: utility variant follows the data-theme the toggle writes", () => {
  expect(css).toContain(
    '@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));',
  );
});

test("switching to light grows a sun from the bottom edge in CSS, so it starts on the first frame", () => {
  const flat = css.replace(/\s+/g, " ");

  expect(flat).toContain("from { clip-path: circle(0 at 50% 100%); }");
  expect(flat).toContain(
    "to { clip-path: circle(var(--sun-radius, 150vmax) at 50% 100%); }",
  );
  expect(flat).toMatch(
    /\[data-transition="sunrise"\]::view-transition-new\(root\) \{ animation: theme-sunrise [^;]* both; \}/,
  );
  expect(flat).toMatch(
    /\[data-transition="sunset"\]::view-transition-old\(root\) \{ z-index: 2; animation: theme-sunrise [^;]* reverse both; \}/,
  );
});

test("the theme switch turns off the default cross-fade so the dawn shows", () => {
  const fade = declarations(
    block(css, "::view-transition-old(root),\n::view-transition-new(root)"),
  );
  expect(fade.animation).toBe("none");
});

const themeTokens = () => declarations(block(css, "@theme inline"));

test("@theme inline exposes every color token as a Tailwind color", () => {
  const colors = [
    "background",
    "foreground",
    "card",
    "card-foreground",
    "popover",
    "popover-foreground",
    "primary",
    "primary-foreground",
    "secondary",
    "secondary-foreground",
    "muted",
    "muted-foreground",
    "accent",
    "accent-foreground",
    "destructive",
    "border",
    "input",
    "ring",
    "brand",
    "brand-foreground",
    "ink",
    "arch",
    "face",
    "sclera",
    "periwinkle",
    "sky",
    "sage",
    "success",
    "chart-1",
    "chart-2",
    "chart-3",
    "chart-4",
    "chart-5",
    "sidebar",
    "sidebar-foreground",
    "sidebar-primary",
    "sidebar-primary-foreground",
    "sidebar-accent",
    "sidebar-accent-foreground",
    "sidebar-border",
    "sidebar-ring",
  ];
  const expected = Object.fromEntries(
    colors.map((name) => [`--color-${name}`, `var(--${name})`]),
  );

  expect(pick(themeTokens(), expected)).toEqual(expected);
});

test("font-sans is Onest and font-mono is Geist Mono, not themselves", () => {
  const expected = {
    "--font-sans": "var(--font-onest)",
    "--font-mono": "var(--font-geist-mono)",
  };

  expect(pick(themeTokens(), expected)).toEqual(expected);
});

test("reduced-motion users get effectively instant animations and transitions", () => {
  const reduced = declarations(
    block(css, "@media (prefers-reduced-motion: reduce)"),
  );
  const expected = {
    "animation-duration": "0.01ms !important",
    "transition-duration": "0.01ms !important",
  };

  expect(pick(reduced, expected)).toEqual(expected);
});

/** What the browser resolves on <html>: dark-mode overrides sit on light. */
const effectiveModes: [string, () => Record<string, string>][] = [
  ["light", lightTokens],
  ["dark", () => ({ ...lightTokens(), ...darkTokens() })],
];

test.each(effectiveModes)(
  "%s mode charts use the blue, periwinkle and sage ramp",
  (_mode, tokens) => {
    const expected = {
      "--chart-1": "#2b4a9a",
      "--chart-2": "#7f98e6",
      "--chart-3": "#7fb8a6",
      "--chart-4": "#b7cdf0",
      "--chart-5": "#8a93a6",
    };

    expect(pick(tokens(), expected)).toEqual(expected);
  },
);

test.each(effectiveModes)(
  "%s mode sidebar follows the card, primary, accent, border and ring tokens",
  (_mode, tokens) => {
    const expected = {
      "--sidebar": "var(--card)",
      "--sidebar-foreground": "var(--card-foreground)",
      "--sidebar-primary": "var(--primary)",
      "--sidebar-primary-foreground": "var(--primary-foreground)",
      "--sidebar-accent": "var(--accent)",
      "--sidebar-accent-foreground": "var(--accent-foreground)",
      "--sidebar-border": "var(--border)",
      "--sidebar-ring": "var(--ring)",
    };

    expect(pick(tokens(), expected)).toEqual(expected);
  },
);

test.each(effectiveModes)(
  "%s mode leaves no color token on the old grey palette",
  (_mode, tokens) => {
    const notHex = Object.entries(tokens())
      .filter(([name]) => name.startsWith("--") && name !== "--radius")
      .filter(([, value]) => !value.startsWith("var("))
      .filter(([, value]) => !/^#[0-9a-f]{6}$/.test(value))
      .map(([name, value]) => `${name}: ${value}`);

    expect(notHex).toEqual([]);
  },
);

test("dark mode overrides every light color token except the shared chart and ribbon colors", () => {
  const light = lightTokens();
  const dark = darkTokens();
  const shared = ["--periwinkle", "--sky", "--sage", "--face", "--sclera"];
  const lightColors = Object.keys(light).filter(
    (name) =>
      light[name].startsWith("#") &&
      !name.startsWith("--chart-") &&
      !shared.includes(name),
  );

  expect(lightColors.filter((name) => !(name in dark))).toEqual([]);
});

test("native controls and scrollbars follow the color scheme in each mode", () => {
  expect({
    light: lightTokens()["color-scheme"],
    dark: darkTokens()["color-scheme"],
  }).toEqual({ light: "light", dark: "dark" });
});

test("base layer suits touch screens: no tap flash, no text inflation, no double-tap zoom", () => {
  const base = block(css, "@layer base");

  expect({
    tapHighlight: declarations(block(base, "body"))[
      "-webkit-tap-highlight-color"
    ],
    textSizeAdjust: declarations(block(base, "html"))["text-size-adjust"],
    touchAction: declarations(block(base, "button, a"))["touch-action"],
  }).toEqual({
    tapHighlight: "transparent",
    textSizeAdjust: "100%",
    touchAction: "manipulation",
  });
});

describe.each(effectiveModes)("%s mode characters", (_mode, tokens) => {
  test.each(["--arch", "--ink", "--periwinkle", "--sage"])(
    "pupils (--face) read on the %s body behind white sclera or directly (3:1)",
    (body) => {
      const t = tokens();
      const best = Math.max(
        contrast(t["--face"], t[body]),
        contrast(t["--face"], t["--sclera"]),
      );
      expect(best).toBeGreaterThanOrEqual(3);
    },
  );
});
