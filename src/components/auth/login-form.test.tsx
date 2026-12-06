import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, mock, test } from "bun:test";

import type { SignInInput } from "@/lib/auth";
import { renderWithRouter } from "@/test/router";

import { LoginForm } from "./login-form";

function fakeSignIn() {
  return mock(async (input: SignInInput) => ({ email: input.email }));
}

test("renders the heading, the email and password fields and the sign in button", () => {
  renderWithRouter(<LoginForm />);

  expect(
    screen.getByRole("heading", { level: 1, name: "Welcome back!" }),
  ).toBeTruthy();
  expect(screen.getByLabelText("Email")).toBeTruthy();
  expect(screen.getByLabelText("Password")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
});

test("configures the fields for email keyboards, autofill and custom validation messages", () => {
  renderWithRouter(<LoginForm />);

  const email = screen.getByLabelText("Email");
  expect(email.getAttribute("type")).toBe("email");
  expect(email.getAttribute("inputmode")).toBe("email");
  expect(email.getAttribute("autocomplete")).toBe("username");
  expect((email as HTMLInputElement).required).toBe(true);

  const password = screen.getByLabelText("Password");
  expect(password.getAttribute("type")).toBe("password");
  expect(password.getAttribute("autocomplete")).toBe("current-password");
  expect((password as HTMLInputElement).required).toBe(true);

  const form = screen.getByRole("form", { name: "Welcome back!" });
  expect((form as HTMLFormElement).noValidate).toBe(true);
});

test("the show password toggle reveals and hides the typed password", async () => {
  renderWithRouter(<LoginForm />);
  const password = screen.getByLabelText("Password") as HTMLInputElement;
  const toggle = screen.getByRole("button", { name: "Show password" });
  await userEvent.type(password, "  s3cret  ");
  expect(toggle.getAttribute("aria-pressed")).toBe("false");

  await userEvent.click(toggle);

  expect(password.type).toBe("text");
  expect(toggle.getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("button", { name: "Show password" })).toBe(toggle);
  expect(password.value).toBe("  s3cret  ");

  await userEvent.click(toggle);

  expect(password.type).toBe("password");
  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  expect(password.value).toBe("  s3cret  ");
});

test("leaving the email field shows what is wrong and ties the message to the input", async () => {
  renderWithRouter(<LoginForm />);
  const email = screen.getByLabelText("Email");

  await userEvent.click(email);
  await userEvent.click(document.body);

  const alert = screen.getByRole("alert");
  expect(alert.textContent).toBe("Enter your email address.");
  expect(email.getAttribute("aria-invalid")).toBe("true");
  expect(email.getAttribute("aria-describedby")).toBe(alert.id);

  await userEvent.type(email, "owner");
  await userEvent.click(document.body);

  expect(screen.getByRole("alert").textContent).toBe(
    "Enter a valid email address, like name@restaurant.com.",
  );
});

test("typing a valid email clears its error without leaving the field", async () => {
  renderWithRouter(<LoginForm />);
  const email = screen.getByLabelText("Email");
  await userEvent.click(email);
  await userEvent.click(document.body);
  expect(screen.getByRole("alert")).toBeTruthy();

  await userEvent.type(email, "owner@restaurant.com");

  expect(screen.queryByRole("alert")).toBeNull();
  expect(email.hasAttribute("aria-invalid")).toBe(false);
  expect(email.hasAttribute("aria-describedby")).toBe(false);
  expect(document.activeElement).toBe(email);
});

test("leaving the password field empty asks for the password", async () => {
  renderWithRouter(<LoginForm />);
  const password = screen.getByLabelText("Password");

  await userEvent.click(password);
  await userEvent.click(document.body);

  const alert = screen.getByRole("alert");
  expect(alert.textContent).toBe("Enter your password.");
  expect(password.getAttribute("aria-invalid")).toBe("true");
  expect(password.getAttribute("aria-describedby")).toBe(alert.id);
});

test("submitting an invalid form shows every error, focuses the first invalid field and does not sign in", async () => {
  const signIn = fakeSignIn();
  renderWithRouter(<LoginForm signIn={signIn} />);
  const email = screen.getByLabelText("Email");
  const password = screen.getByLabelText("Password");
  const submit = screen.getByRole("button", { name: "Sign in" });

  await userEvent.click(submit);

  expect(screen.getAllByRole("alert")).toHaveLength(2);
  expect(document.activeElement).toBe(email);
  expect(signIn).not.toHaveBeenCalled();

  await userEvent.type(email, "owner@restaurant.com");
  await userEvent.click(submit);

  expect(document.activeElement).toBe(password);
  expect(signIn).not.toHaveBeenCalled();
});

test("a valid submit signs in with the trimmed email and verbatim password, stays pending and then opens the dashboard", async () => {
  let finishSignIn!: () => void;
  const signIn = mock<(input: SignInInput) => Promise<unknown>>(
    () =>
      new Promise((resolve) => {
        finishSignIn = () => resolve(undefined);
      }),
  );
  const { router } = renderWithRouter(<LoginForm signIn={signIn} />);
  await userEvent.type(
    screen.getByLabelText("Email"),
    "  owner@restaurant.com  ",
  );
  await userEvent.type(screen.getByLabelText("Password"), "  pw with spaces  ");

  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

  expect(signIn).toHaveBeenCalledTimes(1);
  expect(signIn).toHaveBeenCalledWith({
    email: "owner@restaurant.com",
    password: "  pw with spaces  ",
  });
  // No spinner: the button only disables while the check runs.
  const pendingButton = screen.getByRole("button", { name: "Sign in" });
  expect((pendingButton as HTMLButtonElement).disabled).toBe(true);
  expect(pendingButton.querySelector(".animate-spin")).toBeNull();
  expect(router.pushed).toEqual([]);

  await act(async () => finishSignIn());

  expect(router.pushed).toEqual(["/dashboard"]);
  // The page is navigating away, so the form must not become usable again.
  expect(
    (screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
});

test("submitting uses autofilled values that never fired a change event", async () => {
  const signIn = fakeSignIn();
  renderWithRouter(<LoginForm signIn={signIn} />);
  (screen.getByLabelText("Email") as HTMLInputElement).value =
    "owner@restaurant.com";
  (screen.getByLabelText("Password") as HTMLInputElement).value = "autofilled";

  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

  expect(signIn).toHaveBeenCalledWith({
    email: "owner@restaurant.com",
    password: "autofilled",
  });
  expect(screen.queryByRole("alert")).toBeNull();
});

test("submitting again while a sign-in is pending does not sign in twice", async () => {
  const signIn = mock<(input: SignInInput) => Promise<unknown>>(
    () => new Promise(() => {}),
  );
  renderWithRouter(<LoginForm signIn={signIn} />);
  await userEvent.type(screen.getByLabelText("Email"), "owner@restaurant.com");
  await userEvent.type(screen.getByLabelText("Password"), "pw");

  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  // A programmatic submit, or one in the gap before React re-renders, still
  // reaches the handler, so the guard has to hold on its own.
  fireEvent.submit(screen.getByRole("form", { name: "Welcome back!" }));

  expect(signIn).toHaveBeenCalledTimes(1);
});

test("a failed sign-in shows a form error, re-enables the form and hides the error while retrying", async () => {
  const signIn = mock<(input: SignInInput) => Promise<unknown>>()
    .mockRejectedValueOnce(new Error("invalid credentials"))
    .mockImplementationOnce(() => new Promise(() => {}));
  const { router } = renderWithRouter(<LoginForm signIn={signIn} />);
  await userEvent.type(screen.getByLabelText("Email"), "owner@restaurant.com");
  await userEvent.type(screen.getByLabelText("Password"), "wrong");

  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe(
    "We couldn't sign you in. Check your email and password, then try again.",
  );
  const button = screen.getByRole("button", { name: "Sign in" });
  expect((button as HTMLButtonElement).disabled).toBe(false);
  expect(router.pushed).toEqual([]);

  await userEvent.click(button);

  expect(screen.queryByRole("alert")).toBeNull();
  expect(
    (screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  expect(signIn).toHaveBeenCalledTimes(2);
});

test("offers a forgot password link", () => {
  renderWithRouter(<LoginForm />);

  const link = screen.getByRole("link", { name: "Forgot password?" });

  expect(link.getAttribute("href")).toBe("/forgot-password");
});

test("typing a password clears its error", async () => {
  renderWithRouter(<LoginForm />);
  const password = screen.getByLabelText("Password");
  await userEvent.click(password);
  await userEvent.click(document.body);
  expect(screen.getByRole("alert")).toBeTruthy();

  await userEvent.type(password, "x");

  expect(screen.queryByRole("alert")).toBeNull();
  expect(password.hasAttribute("aria-invalid")).toBe(false);
  expect(password.hasAttribute("aria-describedby")).toBe(false);
});

test("trims whitespace the browser leaves around the email before signing in", async () => {
  const signIn = fakeSignIn();
  renderWithRouter(<LoginForm signIn={signIn} />);
  const email = screen.getByLabelText<HTMLInputElement>("Email");
  // type="email" strips surrounding whitespace by itself. As plain text the
  // padding survives, so only the form's own trimming can remove it.
  email.type = "text";
  email.value = "  owner@restaurant.com  ";
  screen.getByLabelText<HTMLInputElement>("Password").value = "pw";

  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

  expect(signIn).toHaveBeenCalledWith({
    email: "owner@restaurant.com",
    password: "pw",
  });
});

test("the form posts, so a submit before hydration keeps the password out of the URL", () => {
  renderWithRouter(<LoginForm />);

  const form = screen.getByRole("form", { name: "Welcome back!" });

  expect((form as HTMLFormElement).method).toBe("post");
});

test("resubmitting an invalid form drops the previous sign-in failure banner", async () => {
  const signIn = mock<
    (input: SignInInput) => Promise<unknown>
  >().mockRejectedValueOnce(new Error("invalid credentials"));
  renderWithRouter(<LoginForm signIn={signIn} />);
  const email = screen.getByLabelText("Email");
  await userEvent.type(email, "owner@restaurant.com");
  await userEvent.type(screen.getByLabelText("Password"), "wrong");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByRole("alert");

  await userEvent.clear(email);
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

  const alerts = screen.getAllByRole("alert");
  expect(alerts).toHaveLength(1);
  expect(alerts[0].textContent).toBe("Enter your email address.");
  expect(signIn).toHaveBeenCalledTimes(1);
});

test("after a failed sign-in focus returns to the password field", async () => {
  const signIn = mock<
    (input: SignInInput) => Promise<unknown>
  >().mockRejectedValueOnce(new Error("invalid credentials"));
  renderWithRouter(<LoginForm signIn={signIn} />);
  await userEvent.type(screen.getByLabelText("Email"), "owner@restaurant.com");
  await userEvent.type(screen.getByLabelText("Password"), "wrong");

  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByRole("alert");

  expect(document.activeElement).toBe(screen.getByLabelText("Password"));
});

test("submitting hides a revealed password", async () => {
  const signIn = mock<(input: SignInInput) => Promise<unknown>>(
    () => new Promise(() => {}),
  );
  renderWithRouter(<LoginForm signIn={signIn} />);
  const password = screen.getByLabelText<HTMLInputElement>("Password");
  const toggle = screen.getByRole("button", { name: "Show password" });
  await userEvent.type(screen.getByLabelText("Email"), "owner@restaurant.com");
  await userEvent.type(password, "hunter2");
  await userEvent.click(toggle);
  expect(password.type).toBe("text");

  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

  expect(signIn).toHaveBeenCalledTimes(1);
  expect(password.type).toBe("password");
  expect(toggle.getAttribute("aria-pressed")).toBe("false");
});
