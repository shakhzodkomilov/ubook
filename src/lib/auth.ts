"use server";

export type SignInInput = { email: string; password: string };

// Static test account until a real auth backend exists. It lives in the
// environment (.env.local) and is only read here, on the server.
export async function signIn({
  email,
  password,
}: SignInInput): Promise<{ email: string }> {
  const testEmail = process.env.TEST_USER_EMAIL;
  const testPassword = process.env.TEST_USER_PASSWORD;
  if (!testEmail || !testPassword) {
    throw new Error(
      "Test user is not configured: set TEST_USER_EMAIL and TEST_USER_PASSWORD in .env.local",
    );
  }

  if (
    email.toLowerCase() !== testEmail.toLowerCase() ||
    password !== testPassword
  ) {
    throw new Error("Invalid email or password");
  }
  return { email: testEmail };
}
