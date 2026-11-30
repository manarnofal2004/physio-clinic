import {
  Box,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { BarChart } from "@mui/x-charts/BarChart";
import { useTranslation } from "react-i18next";
import { EmptyState } from "@/components/feedback/EmptyState";
import type { DashboardStats } from "./api";
import { monthLabel, srOnly } from "./format";

export type Range = 6 | 12;

// The time range beside the chart's title.
export const RangeToggle = ({
  value,
  onChange,
}: {
  value: Range;
  onChange: (r: Range) => void;
}) => {
  const { t } = useTranslation();
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={value}
      onChange={(_, v: Range | null) => v && onChange(v)}
      aria-label={t("dashboard.overTime.range")}
      sx={{
        flexShrink: 0,
        "& .MuiToggleButton-root": { py: 0.25, px: 1.25, whiteSpace: "nowrap" },
      }}
    >
      <ToggleButton value={6}>{t("dashboard.overTime.six")}</ToggleButton>
      <ToggleButton value={12}>{t("dashboard.overTime.twelve")}</ToggleButton>
    </ToggleButtonGroup>
  );
};

// Reports per month as rounded olive bars over the last 6 or 12 months. This month is
// still running, so its bar is honey and the legend says "so far": a short bar there
// is not a drop. Hovering shows the month and its number; a hidden table repeats the
// data for screen readers.
export const ReportsTrend = ({
  data,
  months,
}: {
  data: DashboardStats["reportsOverTime"];
  months: Range;
}) => {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const shown = data.slice(-months);
  // On phones twelve month names don't fit side by side, in either language.
  const narrow = useMediaQuery(theme.breakpoints.down("sm"));
  const primary = theme.palette.primary.main;
  const honey = theme.palette.warning.main;

  if (data.every((d) => d.count === 0)) return <EmptyState title={t("dashboard.overTime.empty")} />;

  return (
    <Box sx={{ position: "relative" }}>
      {/* Time runs left to right in both languages. */}
      <Box dir="ltr" sx={{ mx: -1 }}>
        <BarChart
          height={220}
          margin={{ top: 12, right: 12, bottom: 4, left: 4 }}
          hideLegend
          borderRadius={6}
          grid={{ horizontal: true }}
          xAxis={[
            {
              scaleType: "band",
              data: shown.map((d) => d.month),
              categoryGapRatio: 0.45,
              valueFormatter: (m: string, ctx) =>
                monthLabel(m, i18n.language, ctx.location === "tooltip"),
              tickLabelStyle: { fontSize: 12 },
              // Arabic month names are long, and phones are narrow: over a year, every
              // other month (always including this one) so they never overlap.
              tickLabelInterval: (_: string, index: number) =>
                months === 6 ||
                (i18n.language !== "ar" && !narrow) ||
                (shown.length - 1 - index) % 2 === 0,
              disableLine: true,
              disableTicks: true,
              colorMap: {
                type: "ordinal",
                values: shown.map((d) => d.month),
                colors: shown.map((_, i) => (i === shown.length - 1 ? honey : primary)),
              },
            },
          ]}
          yAxis={[{ width: 28, tickMinStep: 1, disableLine: true, disableTicks: true }]}
          series={[{ data: shown.map((d) => d.count), label: t("dashboard.reports") }]}
          sx={{
            "& .MuiChartsGrid-line": { stroke: theme.palette.divider, strokeDasharray: "3 4" },
          }}
        />
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mt: 0.5 }}>
        <Box sx={{ width: 10, height: 10, borderRadius: "3px", bgcolor: "warning.main" }} />
        <Typography variant="caption" color="text.secondary">
          {t("dashboard.overTime.soFar")}
        </Typography>
      </Box>

      <Box component="table" sx={srOnly}>
        <caption>{t("dashboard.overTime.title")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("dashboard.overTime.month")}</th>
            <th scope="col">{t("dashboard.reports")}</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((d) => (
            <tr key={d.month}>
              <th scope="row">{monthLabel(d.month, i18n.language, true)}</th>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  );
};
