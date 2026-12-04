import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_NAME, hasActiveSession } from "@/lib/auth/session";
import { DEFAULT_LOCALE, LOCALE_COOKIE } from "@/i18n/config";
import { detectLocale } from "@/i18n/detect-locale";

const LOGIN_PATH = "/";
const DASHBOARD_PATH = "/dashboard";
const GUEST_ONLY_PATHS = new Set(["/", "/register"]);

function redirectTo(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  return NextResponse.redirect(url);
}

function clearSessionCookie(response: NextResponse) {
  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

/**
 * Language for a visitor who has not chosen one, or null once they have.
 * Someone who picked a language carries the NEXT_LOCALE cookie, so detection
 * never overrides their choice.
 */
function detectLocaleForRequest(request: NextRequest) {
  // A locale other than the default means the URL carries an explicit
  // prefix (/en, /es): the visitor asked for that language, so leave it
  // alone. An empty locale means i18n routing is off (bare unit requests),
  // and NextURL would reject the assignment below.
  if (request.nextUrl.locale !== DEFAULT_LOCALE) {
    return null;
  }

  if (request.cookies.get(LOCALE_COOKIE)?.value) {
    return null;
  }

  return detectLocale({
    cookieLocale: null,
    getHeader: (name) => request.headers.get(name),
  });
}

function persistLocaleCookie(response: NextResponse, locale: string) {
  response.cookies.set({
    name: LOCALE_COOKIE,
    value: locale,
    sameSite: "lax",
    path: "/",
    maxAge: ONE_YEAR_IN_SECONDS,
  });
}

/**
 * First line of route protection: no session cookie (or an expired JWT)
 * never reaches /dashboard, and signed-in users skip the login/register
 * pages. API calls answering 401 are still handled on the client.
 */
export function middleware(request: NextRequest) {
  // Detection only runs until the visitor has a language saved. When it picks
  // a different one, redirect there; the auth checks below then run on that
  // request instead, so a redirect never skips route protection.
  const detectedLocale = detectLocaleForRequest(request);
  if (detectedLocale && detectedLocale !== request.nextUrl.locale) {
    const url = request.nextUrl.clone();
    url.locale = detectedLocale;

    const localeResponse = NextResponse.redirect(url);
    persistLocaleCookie(localeResponse, detectedLocale);
    return localeResponse;
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const authenticated = hasActiveSession(token);
  const isGuestOnlyPath = GUEST_ONLY_PATHS.has(request.nextUrl.pathname);

  let response: NextResponse;
  if (isGuestOnlyPath) {
    response = authenticated
      ? redirectTo(request, DASHBOARD_PATH)
      : NextResponse.next();
  } else {
    response = authenticated
      ? NextResponse.next()
      : redirectTo(request, LOGIN_PATH);
  }

  if (token && !authenticated) {
    clearSessionCookie(response);
  }

  // Already on the detected language: remember it so detection stops here.
  if (detectedLocale) {
    persistLocaleCookie(response, detectedLocale);
  }

  return response;
}

export const config = {
  matcher: ["/", "/register", "/dashboard/:path*"],
};
