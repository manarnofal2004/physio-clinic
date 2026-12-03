import { dateLocale } from "@/lib/dates";

// A report day such as "20 Oct 2026", in the page language with Latin digits.
export const formatDay = (iso: string, language: string) =>
  new Intl.DateTimeFormat(dateLocale(language), {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
