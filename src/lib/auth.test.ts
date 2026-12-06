import { afterEach, beforeEach, expect, test } from "bun:test";

import { signIn } from "./auth";

const EMAIL = "chef@ubook.test";
const PASSWORD = "s3cret-Pass";

const saved = {
  email: process.env.TEST_USER_EMAIL,
  password: process.env.TEST_USER_PASSWORD,
};

function restore(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

beforeEach(() => {
  process.env.TEST_USER_EMAIL = EMAIL;
  process.env.TEST_USER_PASSWORD = PASSWORD;
});

afterEach(() => {
  restore("TEST_USER_EMAIL", saved.email);
  restore("TEST_USER_PASSWORD", saved.password);
});

test("signIn resolves with the email of the test user from the environment", async () => {
  const result = await signIn({ email: EMAIL, password: PASSWORD });

  expect(result).toEqual({ email: EMAIL });
});

test("signIn rejects a wrong password", async () => {
  const attempt = signIn({ email: EMAIL, password: `${PASSWORD}x` });

  expect(attempt).rejects.toThrow();
});

test("signIn compares the password case-sensitively", async () => {
  const attempt = signIn({ email: EMAIL, password: PASSWORD.toUpperCase() });

  expect(attempt).rejects.toThrow();
});

test("signIn rejects an email that is not the test user", async () => {
  const attempt = signIn({
    email: "stranger@restaurant.com",
    password: PASSWORD,
  });

  expect(attempt).rejects.toThrow();
});

test("signIn ignores the case of the email", async () => {
  const result = await signIn({
    email: EMAIL.toUpperCase(),
    password: PASSWORD,
  });

  expect(result).toEqual({ email: EMAIL });
});

test("signIn rejects every attempt when the test user is not configured", async () => {
  delete process.env.TEST_USER_EMAIL;
  delete process.env.TEST_USER_PASSWORD;

  const attempt = signIn({ email: EMAIL, password: PASSWORD });

  expect(attempt).rejects.toThrow();
});

test("signIn does not let empty credentials match an empty configuration", async () => {
  process.env.TEST_USER_EMAIL = "";
  process.env.TEST_USER_PASSWORD = "";

  const attempt = signIn({ email: "", password: "" });

  expect(attempt).rejects.toThrow();
});

test("auth is a server action file, so the credentials never reach the browser bundle", async () => {
  const source = await Bun.file(`${import.meta.dir}/auth.ts`).text();

  expect(source.trimStart().startsWith('"use server"')).toBe(true);
});
