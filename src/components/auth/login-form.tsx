"use client";

import { CircleAlert, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { signIn as defaultSignIn, type SignInInput } from "@/lib/auth";
import { validateEmail, validatePassword } from "@/lib/login-validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useGaze } from "./gaze";

const AFTER_LOGIN_PATH = "/dashboard";
const SIGN_IN_FAILED_MESSAGE =
  "We couldn't sign you in. Check your email and password, then try again.";

type Field = "email" | "password";
type FieldErrors = Partial<Record<Field, string>>;

// Fields on the cotton card: a muted edge that darkens to ink on hover and
// focus. The focus outline comes from the base layer and appears instantly.
// The primitives set outline-none, so restore the ink focus outline here.
const FOCUS_CLASS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid";

const FIELD_CLASS =
  FOCUS_CLASS +
  " h-12 rounded-lg border border-input bg-card px-3 text-base transition-[border-color] duration-150 hover:border-foreground focus-visible:border-foreground focus-visible:ring-0 aria-invalid:border-destructive aria-invalid:ring-0";

const validators: Record<Field, (value: string) => string | undefined> = {
  email: validateEmail,
  password: validatePassword,
};

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p
      id={id}
      role="alert"
      className="text-sm [overflow-wrap:anywhere] text-destructive"
    >
      {children}
    </p>
  );
}

export function LoginForm({
  signIn = defaultSignIn,
}: {
  signIn?: (input: SignInInput) => Promise<unknown>;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string>();
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const { report } = useGaze();

  function setPasswordVisible(visible: boolean) {
    setShowPassword(visible);
    report({ passwordVisible: visible });
  }

  function validateField(field: Field, value: string) {
    setErrors((current) => ({ ...current, [field]: validators[field](value) }));
  }

  // Once a field shows an error, it clears as soon as the value is valid.
  function clearErrorWhenValid(field: Field, value: string) {
    if (errors[field] && !validators[field](value)) {
      setErrors((current) => ({ ...current, [field]: undefined }));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    setFormError(undefined);
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email")).trim();
    const password = String(data.get("password"));
    const nextErrors: FieldErrors = {
      email: validateEmail(email),
      password: validatePassword(password),
    };
    setErrors(nextErrors);

    if (nextErrors.email) {
      emailRef.current?.focus();
      return;
    }
    if (nextErrors.password) {
      passwordRef.current?.focus();
      return;
    }

    setPending(true);
    setPasswordVisible(false);
    try {
      await signIn({ email, password });
    } catch {
      setFormError(SIGN_IN_FAILED_MESSAGE);
      report({ sad: true });
      setPending(false);
      // The button was disabled while focused, so focus fell back to <body>.
      passwordRef.current?.focus();
      return;
    }
    // Stay pending: the page is navigating away.
    router.push(AFTER_LOGIN_PATH);
  }

  return (
    <form
      aria-labelledby="login-heading"
      method="post"
      noValidate
      onSubmit={handleSubmit}
      className="space-y-6"
    >
      {/* The logo goes above the heading once the new one is ready. */}
      <header className="flex flex-col items-center text-center">
        <div className="space-y-2">
          <h1
            id="login-heading"
            className="text-3xl leading-[1.05] font-semibold tracking-display text-pretty sm:text-4xl"
          >
            Welcome back!
          </h1>
          <p className="text-muted-foreground">Please enter your details.</p>
        </div>
      </header>

      <div className="space-y-2">
        <Label htmlFor="email" className="text-muted-foreground">
          Email
        </Label>
        <Input
          ref={emailRef}
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="name@restaurant.com"
          required
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "email-error" : undefined}
          className={FIELD_CLASS}
          onFocus={(event) =>
            report({
              focus: "email",
              emailLength: event.currentTarget.value.length,
            })
          }
          onBlur={(event) => {
            report({ focus: null });
            validateField("email", event.currentTarget.value);
          }}
          onChange={(event) => {
            report({
              emailLength: event.currentTarget.value.length,
              sad: false,
            });
            clearErrorWhenValid("email", event.currentTarget.value);
          }}
        />
        {errors.email && (
          <FieldError id="email-error">{errors.email}</FieldError>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password" className="text-muted-foreground">
          Password
        </Label>
        <div className="relative">
          <Input
            ref={passwordRef}
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            className={`${FIELD_CLASS} pr-12`}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "password-error" : undefined}
            onFocus={() => report({ focus: "password" })}
            onBlur={(event) => {
              report({ focus: null });
              validateField("password", event.currentTarget.value);
            }}
            onChange={(event) => {
              report({ sad: false });
              clearErrorWhenValid("password", event.currentTarget.value);
            }}
          />
          <button
            type="button"
            aria-label="Show password"
            aria-pressed={showPassword}
            onClick={() => setPasswordVisible(!showPassword)}
            className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground active:scale-95"
          >
            {showPassword ? (
              <EyeOff className="size-5" aria-hidden="true" />
            ) : (
              <Eye className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
        {errors.password && (
          <FieldError id="password-error">{errors.password}</FieldError>
        )}
        <div className="flex justify-end">
          {/* prefetch={false}: the page does not exist yet, so a prefetch 404s.
              Remove it once /forgot-password exists. */}
          <Link
            href="/forgot-password"
            prefetch={false}
            className="-my-2 inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-muted-foreground decoration-1 underline-offset-[0.2em] hover:text-foreground hover:underline focus-visible:relative focus-visible:z-10 active:text-foreground"
          >
            Forgot password?
          </Link>
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm [overflow-wrap:anywhere] text-destructive"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <Button
        type="submit"
        disabled={pending}
        aria-busy={pending || undefined}
        className={`${FOCUS_CLASS} h-12 w-full gap-2 rounded-lg bg-primary text-base font-medium text-primary-foreground shadow-press transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-px hover:bg-primary hover:shadow-lift focus-visible:ring-0 active:translate-y-px active:shadow-none disabled:translate-y-0 disabled:opacity-60 disabled:shadow-none`}
      >
        Sign in
      </Button>
    </form>
  );
}
