import { Box, Typography, useTheme } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { BarChart } from "@mui/x-charts/BarChart";
import { useTranslation } from "react-i18next";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { clinicDay, dateLocale } from "@/lib/dates";
import { useMonthSessions } from "./api";
import { srOnly } from "./format";

// "YYYY-MM-DD" a number of days later, and the Sunday of its week.
const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const sundayOf = (day: string) => addDays(day, -new Date(`${day}T00:00:00Z`).getUTCDay());

// Bookings per working day this week (Sunday to Thursday), waiting and confirmed
// together. Today's bar is the deep olive, the other days a lighter one. A week can
// cross into the next month, so both months are asked for (the calendar shares them).
export const WeekBookings = () => {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const today = clinicDay(new Date());
  const days = Array.from({ length: 5 }, (_, i) => addDays(sundayOf(today), i));
  const firstMonth = days[0]!.slice(0, 7);
  const lastMonth = days[4]!.slice(0, 7);
  const a = useMonthSessions(firstMonth, true);
  const b = useMonthSessions(lastMonth, lastMonth !== firstMonth);
  const loading = a.isPending || (lastMonth !== firstMonth && b.isPending);
  const failed = (a.isError && !a.data) || (b.isError && !b.data);
  if (loading) return <LoadingState label={t("common.loading")} minHeight={200} />;
  if (failed)
    return (
      <ErrorState
        title={t("dashboard.week.error")}
        retryLabel={t("dashboard.retry")}
        onRetry={() => {
          void a.refetch();
          void b.refetch();
        }}
      />
    );
  const sessions = [...(a.data ?? []), ...(lastMonth !== firstMonth ? (b.data ?? []) : [])];
  const counts = days.map((d) => sessions.filter((r) => clinicDay(r.scheduledAt) === d).length);
  // A week with no bookings says so, instead of an empty chart.
  if (counts.every((count) => count === 0)) return <EmptyState title={t("dashboard.week.empty")} />;
  const label = (d: string, long = false) =>
    new Intl.DateTimeFormat(dateLocale(i18n.language), {
      weekday: long ? "long" : "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${d}T00:00:00Z`));

  return (
    <Box sx={{ position: "relative" }}>
      {/* The week runs left to right in both languages, like the other charts. */}
      <Box dir="ltr" sx={{ mx: -1 }}>
        <BarChart
          height={200}
          margin={{ top: 18, right: 12, bottom: 4, left: 4 }}
          hideLegend
          borderRadius={6}
          grid={{ horizontal: true }}
          xAxis={[
            {
              scaleType: "band",
              data: days,
              categoryGapRatio: 0.5,
              valueFormatter: (d: string, ctx) => label(d, ctx.location === "tooltip"),
              tickLabelStyle: { fontSize: 12 },
              disableLine: true,
              disableTicks: true,
              colorMap: {
                type: "ordinal",
                values: days,
                colors: days.map((d) =>
                  d === today
                    ? theme.palette.primary.main
                    : alpha(theme.palette.primary.main, 0.35),
                ),
              },
            },
          ]}
          yAxis={[{ width: 28, tickMinStep: 1, disableLine: true, disableTicks: true }]}
          series={[{ data: counts, label: t("dashboard.week.bookings"), barLabel: "value" }]}
          sx={{
            "& .MuiChartsGrid-line": { stroke: theme.palette.divider, strokeDasharray: "3 4" },
            "& .MuiBarLabel-root": {
              fill: theme.palette.text.primary,
              fontSize: 12,
              fontWeight: 600,
            },
          }}
        />
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
        {t("dashboard.week.todayHint")}
      </Typography>
      <Box component="table" sx={srOnly}>
        <caption>{t("dashboard.week.title")}</caption>
        <tbody>
          {days.map((d, i) => (
            <tr key={d}>
              <th scope="row">{label(d, true)}</th>
              <td>{counts[i]}</td>
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  );
};
