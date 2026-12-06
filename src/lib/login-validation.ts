const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value: string): string | undefined {
  const email = value.trim();
  if (!email) return "Enter your email address.";
  if (!EMAIL_PATTERN.test(email)) {
    return "Enter a valid email address, like name@restaurant.com.";
  }
  return undefined;
}

// Login must not enforce a password policy, so only emptiness is checked and
// the value is never trimmed.
export function validatePassword(value: string): string | undefined {
  if (!value) return "Enter your password.";
  return undefined;
}
