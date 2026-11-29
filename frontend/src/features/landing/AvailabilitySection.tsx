import { Box, Button, Typography } from "@mui/material";
import { CalendarPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { DayRuler } from "@/features/availability/DayRuler";
import { useAvailability, useDateOptions, useTodayOverview } from "@/features/booking/hooks";
import { LandingSection } from "./LandingSection";

// "Sunday 30 November": a calendar day from the server, named in the page language.
const dayName = (date: string, language: string) =>
  new Intl.DateTimeFormat(language === "ar" ? "ar-u-nu-latn" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));

// Today at the clinic, told the way a visitor asks it: can I still come today, and
// when? One sentence with the free times left and the nearest one, the button down to
// the booking form, and under them the day as a ruler with the sessions running now.
// No names or phone numbers are shown (the server never sends them).
export const AvailabilitySection = () => {
  const { t, i18n } = useTranslation();
  const today = useTodayOverview();
  const slots = useAvailability(today.data?.date ?? "");
  const dateOptions = useDateOptions();

  let content;
  if (today.isPending) {
    content = <LoadingState label={t("common.loading")} minHeight={160} />;
  } else if (today.isError) {
    content = (
      <ErrorState
        title={t("availability.loadFailed")}
        retryLabel={t("availability.retry")}
        onRetry={() => void today.refetch()}
      />
    );
  } else {
    const o = today.data;
    const left = o.availableSlotsLeft;
    // The free times list was loaded once; skip any that have passed since.
    const nearest = slots.data?.slots.find((s) => s.scheduledAt > o.now);
    const nextDay = dateOptions.data?.find((d) => d > o.date);

    // The big sentence, and the smaller line under it.
    let headline: string;
    let detail: string | null;
    if (left > 0) {
      headline = t("availability.freeToday", { count: left });
      detail = nearest ? t("availability.nearest", { time: nearest.time }) : null;
    } else {
      headline = t(o.sessions.length > 0 ? "availability.fullToday" : "availability.noneToday");
      detail = nextDay ? t("availability.nextDay", { day: dayName(nextDay, i18n.language) }) : null;
    }
    const running =
      o.runningNow > 0
        ? t("availability.running", { count: o.runningNow })
        : t("availability.runningNone");

    content = (
      <Box>
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", md: "row" },
            alignItems: { xs: "flex-start", md: "flex-end" },
            justifyContent: "space-between",
            gap: { xs: 2.5, md: 4 },
          }}
        >
          <Box aria-live="polite">
            <Typography
              component="p"
              sx={{
                fontFamily: '"Redaction", "El Messiri", serif',
                fontSize: { xs: "1.9rem", md: "2.6rem" },
                lineHeight: 1.15,
                color: "primary.dark",
                fontVariantNumeric: "tabular-nums",
                "&:lang(ar)": { fontWeight: 600 },
              }}
            >
              {headline}
            </Typography>
            {detail && (
              <Typography sx={{ mt: 1, fontSize: "1.15rem", color: "text.secondary" }}>
                {detail}
              </Typography>
            )}
          </Box>
          <Button
            variant="contained"
            color="accent"
            href="/#booking"
            startIcon={<CalendarPlus size={18} />}
            sx={{ flexShrink: 0 }}
          >
            {t(left > 0 ? "availability.bookToday" : "availability.bookCta")}
          </Button>
        </Box>

        <Box sx={{ mt: { xs: 5, md: 7 } }}>
          <Typography sx={{ mb: 2, fontWeight: 600, color: "primary.dark" }}>{running}</Typography>
          <DayRuler overview={o} />
        </Box>
      </Box>
    );
  }

  return (
    <LandingSection
      id="availability"
      title={t("availability.title")}
      intro={t("availability.intro")}
      tinted
    >
      {content}
    </LandingSection>
  );
};
