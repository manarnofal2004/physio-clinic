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
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { clinicDay, clinicTime } from "@/features/dashboard/format";
import { useRescheduleNews } from "./api";
import { sessionDay } from "./format";

// A clinic day ("YYYY-MM-DD") moved by a number of days. dayjs reads the text as a
// plain date, so no time zone gets in the way.
const shiftDay = (day: string, days: number) => dayjs(day).add(days, "day").format("YYYY-MM-DD");

// Staff news: the sessions that were moved to another time on one day, with arrows
// to look at earlier days. Nothing can be moved in the future, so it stops at today.
export const RescheduleNews = () => {
  const { t, i18n } = useTranslation();
  const rtl = useTheme().direction === "rtl";
  const today = clinicDay(new Date());
  const [day, setDay] = useState(today);
  const news = useRescheduleNews(day);

  const when = (iso: string) => `${sessionDay(iso, i18n.language)} · ${clinicTime(iso)}`;

  // The arrows point the way the page reads: "previous" points left in English and
  // right in Arabic.
  const PrevIcon = rtl ? ChevronRight : ChevronLeft;
  const NextIcon = rtl ? ChevronLeft : ChevronRight;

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
      <Stack component="ul" spacing={1.5} sx={{ listStyle: "none", m: 0, p: 0 }}>
        {news.data.map((n) => (
          <Box component="li" key={n.reservationId}>
            <Typography sx={{ fontWeight: 600 }}>{n.fullName}</Typography>
            <Typography variant="body2">
              {t("reservationsAdmin.news.moved", {
                from: when(n.previousScheduledAt),
                to: when(n.scheduledAt),
              })}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {t("reservationsAdmin.news.movedAt", { time: clinicTime(n.rescheduledAt) })}
            </Typography>
          </Box>
        ))}
      </Stack>
    );
  }

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, mb: 3, borderRadius: 3 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1}
        sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 1.5 }}
      >
        <Box>
          <Typography component="h2" variant="h6">
            {t("reservationsAdmin.news.title")}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t("reservationsAdmin.news.hint")}
          </Typography>
        </Box>

        {/* The day switcher */}
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
          <Tooltip title={t("reservationsAdmin.news.previousDay")}>
            <IconButton
              aria-label={t("reservationsAdmin.news.previousDay")}
              onClick={() => setDay(shiftDay(day, -1))}
            >
              <PrevIcon />
            </IconButton>
          </Tooltip>
          <Typography sx={{ minWidth: 130, textAlign: "center", fontWeight: 600 }}>
            {sessionDay(`${day}T12:00:00Z`, i18n.language)}
          </Typography>
          <Tooltip title={t("reservationsAdmin.news.nextDay")}>
            {/* A disabled button can't show a tooltip, so the span holds it. */}
            <span>
              <IconButton
                aria-label={t("reservationsAdmin.news.nextDay")}
                onClick={() => setDay(shiftDay(day, 1))}
                disabled={day >= today}
              >
                <NextIcon />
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
