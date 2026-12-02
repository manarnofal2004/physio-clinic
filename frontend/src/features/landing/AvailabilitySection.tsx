import { Box, Button, Typography } from "@mui/material";
import { CalendarPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { DayPage } from "@/features/availability/DayPage";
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

// Today at the clinic, as a page of the appointment book: every time of the day,
// booked ones struck through and free ones ready to tap, which fills in the booking
// form below. On a closed day (or one with nothing left) it says so and names the
// next open day instead. No names or phone numbers are shown (the server never sends them).
export const AvailabilitySection = () => {
  const { t, i18n } = useTranslation();
  const today = useTodayOverview();
  const slots = useAvailability(today.data?.date ?? "", true);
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
    const nextDay = dateOptions.data?.find((d) => d > o.date);

    if (left === 0 && o.sessions.length === 0) {
      // Closed today (Friday, Saturday), or the day is over with nothing booked.
      content = (
        <Box>
          <Typography
            component="p"
            sx={{
              fontFamily: '"Redaction", "El Messiri", serif',
              fontSize: { xs: "1.9rem", md: "2.4rem" },
              color: "primary.dark",
            }}
          >
            {t("availability.noneToday")}
          </Typography>
          {nextDay && (
            <Typography sx={{ mt: 1, fontSize: "1.15rem", color: "text.secondary" }}>
              {t("availability.nextDay", { day: dayName(nextDay, i18n.language) })}
            </Typography>
          )}
          <Button
            variant="contained"
            href="/#booking"
            startIcon={<CalendarPlus size={18} />}
            sx={{ mt: 3 }}
          >
            {t("availability.bookCta")}
          </Button>
        </Box>
      );
    } else if (slots.isPending) {
      // Without the free times every time would look booked, so wait for them too.
      content = <LoadingState label={t("common.loading")} minHeight={160} />;
    } else if (slots.isError) {
      content = (
        <ErrorState
          title={t("availability.slotsFailed")}
          retryLabel={t("availability.retry")}
          onRetry={() => void slots.refetch()}
        />
      );
    } else {
      content = (
        <DayPage
          overview={o}
          slots={slots.data.slots}
          title={t("availability.pageTitle", { day: dayName(o.date, i18n.language) })}
          note={
            left > 0 ? t("availability.freeToday", { count: left }) : t("availability.fullToday")
          }
        />
      );
    }
  }

  return (
    <LandingSection
      id="availability"
      title={t("availability.title")}
      intro={t("availability.intro")}
      compact
    >
      {content}
    </LandingSection>
  );
};
