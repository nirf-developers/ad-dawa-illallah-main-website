import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing } from "./routing";

/**
 * Messages = the base file `messages/{locale}.json` plus one file per
 * feature namespace in `messages/{locale}/{namespace}.json`. Each feature
 * file holds a single top-level key equal to its namespace, e.g.
 * messages/en/exams.json -> { "exams": { ... } }, used as
 * useTranslations("exams"). Splitting keeps feature work from colliding on
 * one huge JSON file.
 */
export const MESSAGE_NAMESPACES = [
  "exams",
  "gradebook",
  "catalog",
  "learning",
  "engagement",
  "portal",
  "academicsAdmin",
  "orgAdmin",
] as const;

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  const base = (await import(`../messages/${locale}.json`)).default;
  const parts = await Promise.all(
    MESSAGE_NAMESPACES.map(
      async (ns) => (await import(`../messages/${locale}/${ns}.json`)).default
    )
  );

  return {
    locale,
    messages: Object.assign({}, base, ...parts),
  };
});
