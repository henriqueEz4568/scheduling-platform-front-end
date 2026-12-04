import { describe, expect, it } from "vitest";
import {
  detectLocale,
  localeFromAcceptLanguage,
  localeFromCountry,
  readCountry,
} from "@/i18n/detect-locale";

const headers = (values: Record<string, string>) => (name: string) =>
  values[name] ?? null;

describe("readCountry", () => {
  it("reads the Vercel and Cloudflare headers", () => {
    expect(readCountry(headers({ "x-vercel-ip-country": "br" }))).toBe("BR");
    expect(readCountry(headers({ "cf-ipcountry": "ES" }))).toBe("ES");
  });

  it("ignores Cloudflare's unknown marker and malformed values", () => {
    expect(readCountry(headers({ "cf-ipcountry": "XX" }))).toBeNull();
    expect(readCountry(headers({ "cf-ipcountry": "BRA" }))).toBeNull();
    expect(readCountry(headers({}))).toBeNull();
  });
});

describe("localeFromCountry", () => {
  it("maps known countries", () => {
    expect(localeFromCountry("BR")).toBe("pt-BR");
    expect(localeFromCountry("PT")).toBe("pt-BR");
    expect(localeFromCountry("MX")).toBe("es");
    expect(localeFromCountry("US")).toBe("en");
  });

  it("returns null for countries we do not map", () => {
    expect(localeFromCountry("FR")).toBeNull();
    expect(localeFromCountry(null)).toBeNull();
  });
});

describe("localeFromAcceptLanguage", () => {
  it("matches the language subtag", () => {
    expect(localeFromAcceptLanguage("pt-BR,pt;q=0.9")).toBe("pt-BR");
    expect(localeFromAcceptLanguage("es-AR,es;q=0.9")).toBe("es");
    expect(localeFromAcceptLanguage("en-US,en;q=0.9")).toBe("en");
  });

  it("prefers the region subtag over the language", () => {
    // Browser installed in English, but the machine is set to Brazil.
    expect(localeFromAcceptLanguage("en-BR")).toBe("pt-BR");
  });

  it("honours q-values rather than header order", () => {
    expect(localeFromAcceptLanguage("de;q=0.2,es;q=0.9")).toBe("es");
  });

  it("returns null when nothing matches", () => {
    expect(localeFromAcceptLanguage("de-DE,fr;q=0.8")).toBeNull();
    expect(localeFromAcceptLanguage("*")).toBeNull();
    expect(localeFromAcceptLanguage("")).toBeNull();
    expect(localeFromAcceptLanguage(null)).toBeNull();
  });
});

describe("detectLocale", () => {
  it("keeps a language the visitor already chose", () => {
    expect(
      detectLocale({
        cookieLocale: "es",
        getHeader: headers({ "x-vercel-ip-country": "BR" }),
      }),
    ).toBe("es");
  });

  it("prefers the region over the browser language", () => {
    expect(
      detectLocale({
        getHeader: headers({
          "x-vercel-ip-country": "BR",
          "accept-language": "en-US,en;q=0.9",
        }),
      }),
    ).toBe("pt-BR");
  });

  it("falls back to Accept-Language without a region header", () => {
    expect(
      detectLocale({ getHeader: headers({ "accept-language": "es-ES" }) }),
    ).toBe("es");
  });

  it("falls back to pt-BR when the region is unknown", () => {
    expect(detectLocale({ getHeader: headers({}) })).toBe("pt-BR");
    expect(
      detectLocale({
        getHeader: headers({
          "x-vercel-ip-country": "FR",
          "accept-language": "fr-FR",
        }),
      }),
    ).toBe("pt-BR");
  });

  it("ignores a cookie holding a language we do not serve", () => {
    expect(
      detectLocale({ cookieLocale: "de", getHeader: headers({}) }),
    ).toBe("pt-BR");
  });
});
