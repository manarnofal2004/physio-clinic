import { useState } from "react";
import {
  Box,
  Button,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import dayjs from "dayjs";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { CLINIC_TIME_ZONE, clinicDay, clinicTime, dateLocale } from "@/lib/dates";
import { srOnly } from "@/lib/srOnly";
import { useRescheduleNews } from "./api";

// A clinic day ("YYYY-MM-DD") moved by a number of days. dayjs reads the text as a
// plain date, so no time zone gets in the way.
const shiftDay = (day: string, days: number) => dayjs(day).add(days, "day").format("YYYY-MM-DD");

// "Sun 6 Dec" for the clinic day a moment falls on. No year: the news is about days
// close to today.
const shortDay = (iso: string, language: string) =>
  new Intl.DateTimeFormat(dateLocale(language), {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: CLINIC_TIME_ZONE,
  }).format(new Date(iso));

// Staff news: the sessions that were moved to another time on one day, with arrows
// to look at earlier days. Nothing can be moved in the future, so it stops at today.
export const RescheduleNews = () => {
  const { t, i18n } = useTranslation();
  const rtl = useTheme().direction === "rtl";
  const today = clinicDay(new Date());
  const [day, setDay] = useState(today);
  const news = useRescheduleNews(day);

  const when = (iso: string) => `${shortDay(iso, i18n.language)} ${clinicTime(iso)}`;

  // Arrows point the way the page reads: "previous" and "back" point left in English
  // and right in Arabic.
  const PrevIcon = rtl ? ChevronRight : ChevronLeft;
  const NextIcon = rtl ? ChevronLeft : ChevronRight;
  const MovedIcon = rtl ? ArrowLeft : ArrowRight;

  let body;
  if (news.isPending) {
    body = <LoadingState label={t("common.loading")} minHeight={96} />;
  } else if (news.isError) {
    body = (
      <ErrorState
        title={t("reservationsAdmin.news.load")}
        retryLabel={t("reservationsAdmin.retry")}
        onRetry={() => void news.refetch()}
      />
    );
  } else if (news.data.length === 0) {
    body = (
      <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
        {t("reservationsAdmin.news.empty")}
      </Typography>
    );
  } else {
    body = (
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {news.data.map((n) => {
          // Moved within the same day: name the day once, then only the times.
          const sameDay = clinicDay(n.previousScheduledAt) === clinicDay(n.scheduledAt);
          const before = sameDay ? clinicTime(n.previousScheduledAt) : when(n.previousScheduledAt);
          const after = sameDay ? clinicTime(n.scheduledAt) : when(n.scheduledAt);

          return (
            <Box
              component="li"
              key={n.reservationId}
              sx={{ py: 1.5, "&:not(:first-of-type)": { borderTop: 1, borderColor: "divider" } }}
            >
              <Stack
                direction="row"
                spacing={2}
                sx={{ justifyContent: "space-between", alignItems: "baseline" }}
              >
                <Typography sx={{ fontWeight: 600 }}>{n.fullName}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                  {t("reservationsAdmin.news.movedAt", { time: clinicTime(n.rescheduledAt) })}
                </Typography>
              </Stack>

              {/* Screen readers get one clear sentence; the line below is for the eyes. */}
              <Box component="span" sx={srOnly}>
                {t("reservationsAdmin.news.moved", {
                  from: when(n.previousScheduledAt),
                  to: when(n.scheduledAt),
                })}
              </Box>
              <Stack
                aria-hidden
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ alignItems: "center", flexWrap: "wrap", mt: 0.5 }}
              >
                {sameDay && (
                  <Typography variant="body2" color="text.secondary">
                    {shortDay(n.scheduledAt, i18n.language)}
                  </Typography>
                )}
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ textDecoration: "line-through" }}
                >
                  {before}
                </Typography>
                <MovedIcon size={16} />
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {after}
                </Typography>
              </Stack>
            </Box>
          );
        })}
      </Box>
    );
  }

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, mb: 3, borderRadius: 3 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1}
        sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 1 }}
      >
        <Box>
          <Typography component="h2" variant="h6">
            {t("reservationsAdmin.news.title")}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t("reservationsAdmin.news.hint")}
          </Typography>
        </Box>

        {/* The day switcher. The icons take the button's colour (currentColor), so a
            disabled button greys out its arrow too. */}
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
          <Tooltip title={t("reservationsAdmin.news.previousDay")}>
            <IconButton
              aria-label={t("reservationsAdmin.news.previousDay")}
              onClick={() => setDay(shiftDay(day, -1))}
              sx={{ color: "warning.main" }}
            >
              <PrevIcon color="currentColor" />
            </IconButton>
          </Tooltip>
          <Typography sx={{ minWidth: 100, textAlign: "center", fontWeight: 600 }}>
            {shortDay(`${day}T12:00:00Z`, i18n.language)}
          </Typography>
          <Tooltip title={t("reservationsAdmin.news.nextDay")}>
            {/* A disabled button can't show a tooltip, so the span holds it. */}
            <span>
              <IconButton
                aria-label={t("reservationsAdmin.news.nextDay")}
                onClick={() => setDay(shiftDay(day, 1))}
                disabled={day >= today}
                sx={{ color: "warning.main" }}
              >
                <NextIcon color="currentColor" />
              </IconButton>
            </span>
          </Tooltip>
          {day !== today && (
            <Button size="small" onClick={() => setDay(today)}>
              {t("reservationsAdmin.news.today")}
            </Button>
          )}
        </Stack>
      </Stack>

      {body}
    </Paper>
  );
};
