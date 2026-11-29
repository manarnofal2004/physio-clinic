// "Sun 30 Nov 2026": the clinic day a session falls on, in the page language with
// Latin digits. Clinic time, so a late session never shows on the next day.
export const sessionDay = (iso: string, language: string) =>
  new Intl.DateTimeFormat(language === "ar" ? "ar-u-nu-latn" : "en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Hebron",
  }).format(new Date(iso));
