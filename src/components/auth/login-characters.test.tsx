import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, mock, test } from "bun:test";

import type { SignInInput } from "@/lib/auth";
import { renderWithRouter } from "@/test/router";

import { GazeProvider } from "./gaze";
import { LoginCharacters } from "./login-characters";
import { LoginForm } from "./login-form";

function renderStage(
  signIn = mock(async (input: SignInInput) => ({ email: input.email })),
) {
  return renderWithRouter(
    <GazeProvider>
      <LoginCharacters />
      <LoginForm signIn={signIn} />
    </GazeProvider>,
  );
}

function illustration(container: HTMLElement) {
  return container.querySelector('[data-slot="illustration"]')!;
}

function character(container: HTMLElement, name: string) {
  return container.querySelector(`[data-character="${name}"]`)!;
}

test("draws four characters with their eyes and pupils, hidden from assistive technology", () => {
  const { container } = renderStage();

  expect(illustration(container).getAttribute("aria-hidden")).toBe("true");
  expect(container.querySelectorAll('[data-slot="character"]')).toHaveLength(4);
  const eyes = (name: string) =>
    character(container, name).querySelectorAll('[data-slot="pupil"]').length;
  expect({
    arch: eyes("arch"),
    block: eyes("block"),
    capsule: eyes("capsule"),
    dome: eyes("dome"),
  }).toEqual({ arch: 2, block: 2, capsule: 1, dome: 2 });
});

test("the arch has a nose, the capsule a beak and the dome a mouth, each with a sad version", () => {
  const { container } = renderStage();

  for (const name of ["arch", "capsule", "dome"]) {
    const part = character(container, name);
    expect(part.querySelector('[data-slot="feature"]')).toBeTruthy();
    expect(part.querySelector('[data-slot="feature-sad"]')).toBeTruthy();
  }
  expect(
    character(container, "block").querySelector('[data-slot="feature"]'),
  ).toBeNull();
});

test("each character plays a staggered entrance animation, only when motion is allowed", () => {
  const { container } = renderStage();

  const characters = [
    ...container.querySelectorAll<SVGElement>('[data-slot="character"]'),
  ];
  for (const part of characters) {
    expect(
      [...part.classList].some((name) =>
        /^motion-safe:animate-enter-(rise|drop)$/.test(name),
      ),
    ).toBe(true);
  }
  const delays = characters.map((part) => part.style.animationDelay);
  expect(new Set(delays).size).toBe(characters.length);
});

test("the characters lean toward the form while a field has focus", async () => {
  const { container } = renderStage();
  expect(illustration(container).getAttribute("data-lean")).toBe("false");

  await userEvent.click(screen.getByLabelText("Email"));
  expect(illustration(container).getAttribute("data-lean")).toBe("true");

  await userEvent.click(document.body);
  expect(illustration(container).getAttribute("data-lean")).toBe("false");
});

function pupilTransforms(container: HTMLElement) {
  return [...container.querySelectorAll<SVGElement>('[data-slot="pupil"]')].map(
    (pupil) => pupil.style.transform,
  );
}

test("the characters keep their eyes open and look away to the left while the password is visible", async () => {
  const { container } = renderStage();
  const toggle = screen.getByRole("button", { name: "Show password" });
  expect(illustration(container).getAttribute("data-away")).toBe("false");

  await userEvent.click(toggle);
  expect(illustration(container).getAttribute("data-away")).toBe("true");
  expect(container.querySelector('[class*="scale-y"]')).toBeNull();
  expect(new Set(pupilTransforms(container))).toEqual(
    new Set(["translate(-3px, -0.75px)"]),
  );

  await userEvent.click(toggle);
  expect(illustration(container).getAttribute("data-away")).toBe("false");
  expect(pupilTransforms(container)).not.toContain("translate(-3px, -0.75px)");
});

test("every character stands upright: nothing in the drawing is rotated", () => {
  const { container } = renderStage();

  expect(
    illustration(container).querySelectorAll('[transform*="rotate"]'),
  ).toHaveLength(0);
});

test("a failed sign-in does not shake the characters", async () => {
  const signIn = mock(async () => {
    throw new Error("bad credentials");
  });
  const { container } = renderStage(signIn);

  await userEvent.type(screen.getByLabelText("Email"), "owner@cafe.uz");
  await userEvent.type(screen.getByLabelText("Password"), "secret");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByText(/couldn't sign you in/);

  expect(container.querySelector('[class*="animate-shake"]')).toBeNull();
});

test("the characters turn sad after a failed sign-in and cheer up once the user types again", async () => {
  const signIn = mock(async () => {
    throw new Error("bad credentials");
  });
  const { container } = renderStage(signIn);
  expect(illustration(container).getAttribute("data-sad")).toBe("false");

  await userEvent.type(screen.getByLabelText("Email"), "owner@cafe.uz");
  await userEvent.type(screen.getByLabelText("Password"), "secret");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByText(/couldn't sign you in/);
  expect(illustration(container).getAttribute("data-sad")).toBe("true");

  await userEvent.type(screen.getByLabelText("Password"), "!");
  expect(illustration(container).getAttribute("data-sad")).toBe("false");
});
