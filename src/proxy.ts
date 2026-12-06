import { NextResponse, type NextRequest } from "next/server";

import {
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  isLocale,
  negotiateLocale,
} from "@/i18n/config";

/**
 * On the first visit, remembers the language the browser asks for
 * (Accept-Language) in a cookie. After that the cookie, which the language
 * switcher rewrites, decides. URLs carry no locale prefix.
 */
export function proxy(request: NextRequest) {
  if (isLocale(request.cookies.get(LOCALE_COOKIE)?.value)) {
    return NextResponse.next();
  }

  const response = NextResponse.next();
  response.cookies.set(
    LOCALE_COOKIE,
    negotiateLocale(request.headers.get("accept-language")),
    { path: "/", maxAge: LOCALE_COOKIE_MAX_AGE, sameSite: "lax" },
  );
  return response;
}

export const config = {
  // Pages only: skip Next internals, the icon and any file with an extension.
  matcher: ["/((?!_next/|api/|favicon.ico|icon.svg|.*\\..*).*)"],
};
