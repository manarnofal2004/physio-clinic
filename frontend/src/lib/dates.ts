// Dates and times for the whole app. The server sends moments in UTC, and the clinic's
// day and clock are always in its own time zone, whatever the visitor's computer says.
export const CLINIC_TIME_ZONE = "Asia/Hebron";

// The locale for dates in the page language. Arabic keeps Latin digits (1, 2, 3).
export const dateLocale = (language: string) => (language === "ar" ? "ar-u-nu-latn" : "en-GB");

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: CLINIC_TIME_ZONE,
});

// A moment as "HH:MM" in clinic time: "2026-11-02T06:45:00.000Z" -> "08:45".
export const clinicTime = (iso: string) => timeFormatter.format(new Date(iso));

// The clinic day a moment falls on, as "2026-11-16".
export const clinicDay = (iso: string | Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: CLINIC_TIME_ZONE }).format(new Date(iso));

// The clinic day a moment falls on, to show to people: "Sun 30 Nov 2026".
export const clinicDayLabel = (iso: string, language: string) =>
  new Intl.DateTimeFormat(dateLocale(language), {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: CLINIC_TIME_ZONE,
  }).format(new Date(iso));

// The name of a calendar day such as "2026-11-30": "Monday 30 November". It is a day, not
// a moment, so UTC on both sides keeps it from shifting.
export const calendarDayName = (date: string, language: string) =>
  new Intl.DateTimeFormat(dateLocale(language), {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));

// "8 minutes ago", "3 hours ago", "yesterday", in the page language.
export const timeAgo = (iso: string, language: string) => {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  const rtf = new Intl.RelativeTimeFormat(dateLocale(language), { numeric: "auto" });
  if (minutes < 60) return rtf.format(-Math.max(minutes, 0), "minute");
  if (minutes < 60 * 24) return rtf.format(-Math.round(minutes / 60), "hour");
  return rtf.format(-Math.round(minutes / (60 * 24)), "day");
};
