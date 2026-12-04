import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import type { Locale } from "@/types/i18n";

/**
 * Countries whose visitors get each language. Everything outside these lists
 * falls through to Accept-Language and then to DEFAULT_LOCALE, so an
 * unrecognised region never silently becomes English.
 */
const COUNTRY_LOCALE: Record<string, Locale> = {};

const register = (locale: Locale, countries: string[]) => {
  for (const country of countries) {
    COUNTRY_LOCALE[country] = locale;
  }
};

register("pt-BR", ["BR", "PT", "AO", "MZ", "CV", "GW", "ST", "TL"]);
register("es", [
  "ES", "MX", "AR", "CO", "CL", "PE", "VE", "EC", "GT", "CU",
  "BO", "DO", "HN", "PY", "SV", "NI", "CR", "PA", "UY", "PR", "GQ",
]);
register("en", ["US", "GB", "CA", "AU", "NZ", "IE", "ZA", "IN", "SG", "PH", "NG"]);

/** Language subtags we can serve, longest first so "pt-br" beats "pt". */
const LANGUAGE_LOCALE: Record<string, Locale> = {
  pt: "pt-BR",
  es: "es",
  en: "en",
};

/**
 * Country code the edge/CDN attached to the request. Vercel and Cloudflare
 * both expose one; without a CDN there is simply no header and we move on.
 */
export function readCountry(
  getHeader: (name: string) => string | null | undefined,
): string | null {
  const raw =
    getHeader("x-vercel-ip-country") ??
    getHeader("cf-ipcountry") ??
    getHeader("x-country-code");

  if (!raw) {
    return null;
  }

  const country = raw.trim().toUpperCase();
  // Cloudflare sends "XX" for requests it could not place.
  return /^[A-Z]{2}$/.test(country) && country !== "XX" ? country : null;
}

export function localeFromCountry(country: string | null): Locale | null {
  if (!country) {
    return null;
  }

  return COUNTRY_LOCALE[country.toUpperCase()] ?? null;
}

/**
 * Best match from an Accept-Language header, honouring q-values. A region
 * subtag is checked first ("en-BR" -> pt-BR), then the language itself.
 */
export function localeFromAcceptLanguage(
  header: string | null | undefined,
): Locale | null {
  if (!header) {
    return null;
  }

  const entries = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params
        .map((param) => param.trim())
        .find((param) => param.startsWith("q="));
      const quality = q ? Number.parseFloat(q.slice(2)) : 1;

      return {
        tag: tag.trim().toLowerCase(),
        quality: Number.isFinite(quality) ? quality : 0,
      };
    })
    .filter((entry) => entry.tag && entry.tag !== "*" && entry.quality > 0)
    .sort((a, b) => b.quality - a.quality);

  for (const { tag } of entries) {
    const [language, region] = tag.split("-");

    const byRegion = localeFromCountry(region ?? null);
    if (byRegion) {
      return byRegion;
    }

    const byLanguage = LANGUAGE_LOCALE[language];
    if (byLanguage) {
      return byLanguage;
    }
  }

  return null;
}

type DetectLocaleInput = {
  /** Value of the NEXT_LOCALE cookie, when the visitor already chose one. */
  cookieLocale?: string | null;
  getHeader: (name: string) => string | null | undefined;
};

/**
 * Language to serve a visitor who has not chosen one yet.
 *
 * Order: the saved choice, then the region the request came from, then the
 * browser's Accept-Language, then DEFAULT_LOCALE. The region comes before
 * Accept-Language on purpose: someone in Brazil using a browser installed in
 * English is more likely to want pt-BR than en.
 */
export function detectLocale({
  cookieLocale,
  getHeader,
}: DetectLocaleInput): Locale {
  if (isLocale(cookieLocale)) {
    return cookieLocale;
  }

  return (
    localeFromCountry(readCountry(getHeader)) ??
    localeFromAcceptLanguage(getHeader("accept-language")) ??
    DEFAULT_LOCALE
  );
}
