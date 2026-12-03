// Helpers for the dashboard: month names, round chart tops and the clinic's clock.

import { CLINIC_TIME_ZONE, dateLocale } from "@/lib/dates";

// "2026-10" → "Oct" / "October 2026", in the page language with Latin digits.
export const monthLabel = (month: string, language: string, long = false) =>
  new Intl.DateTimeFormat(dateLocale(language), {
    month: long ? "long" : "short",
    ...(long && { year: "numeric" }),
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));

// The hour in the clinic (Asia/Hebron), whatever the computer's time zone.
export const clinicHour = (now = new Date()) =>
  Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: CLINIC_TIME_ZONE,
    }).format(now),
  );

// The weekday (0 = Sunday) and minutes since midnight in the clinic right now.
export const clinicNow = (now = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
    timeZone: CLINIC_TIME_ZONE,
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return {
    day: days.indexOf(get("weekday")),
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
};

// "Monday, 16 November" in the clinic's time zone.
export const clinicToday = (language: string, now = new Date()) =>
  new Intl.DateTimeFormat(dateLocale(language), {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: CLINIC_TIME_ZONE,
  }).format(now);

// Hidden from the eye but read by screen readers: the data tables behind the charts.
export { srOnly } from "@/lib/srOnly";
