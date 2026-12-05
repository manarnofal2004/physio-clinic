import { useEffect, useState, type ReactNode } from "react";
import { Avatar, Box, ButtonBase, Stack, Typography } from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import { CalendarClock, Hourglass, Stethoscope } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import type { Reservation, Therapist } from "@shared/api-types";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { TherapistAvatar } from "@/features/therapists/TherapistAvatar";
import { clinicDay, clinicTime } from "@/lib/dates";
import { useMonthSessions } from "./api";
import { clinicNow } from "./format";
import { Panel } from "./Panel";

const SESSION = 45;
const SHOWN = 4; // people shown in each column before "View all"
const minutesOf = (iso: string) => {
  const [h = 0, m = 0] = clinicTime(iso).split(":").map(Number);
  return h * 60 + m;
};
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

type ColumnKey = "waiting" | "coming" | "now";

// Today at the front desk, as three columns: requests for today still waiting for the
// clinic, confirmed sessions still to come, and who is in a session right now. Each
// person opens the reservations page. It looks again every minute.
export const TodayBoard = ({
  therapists,
  reservationsPath,
}: {
  therapists: Therapist[];
  reservationsPath: string;
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const [now, setNow] = useState(() => clinicNow());
  useEffect(() => {
    const id = setInterval(() => setNow(clinicNow()), 60_000);
    return () => clearInterval(id);
  }, []);
  const today = clinicDay(new Date());
  // The same request as the calendar's month, so it is shared, not repeated.
  const month = useMonthSessions(today.slice(0, 7), true);
  const todays = (month.data ?? []).filter((r) => clinicDay(r.scheduledAt) === today);
  const byId = new Map(therapists.map((th) => [th.id, th]));

  const columns: { key: ColumnKey; icon: ReactNode; tone: string; items: Reservation[] }[] = [
    {
      key: "waiting",
      icon: <Hourglass size={18} />,
      tone: theme.palette.warning.main,
      items: todays.filter((r) => r.status === "pending"),
    },
    {
      key: "coming",
      icon: <CalendarClock size={18} />,
      tone: theme.palette.primary.main,
      items: todays.filter(
        (r) => r.status === "accepted" && minutesOf(r.scheduledAt) > now.minutes,
      ),
    },
    {
      key: "now",
      icon: <Stethoscope size={18} />,
      tone: "#3e6b63",
      items: todays.filter((r) => {
        const start = minutesOf(r.scheduledAt);
        return r.status === "accepted" && start <= now.minutes && now.minutes < start + SESSION;
      }),
    },
  ];

  let body;
  if (month.isPending) body = <LoadingState label={t("common.loading")} minHeight={160} />;
  else if (month.isError && !month.data)
    body = (
      <ErrorState
        title={t("dashboard.board.error")}
        retryLabel={t("dashboard.retry")}
        onRetry={() => void month.refetch()}
      />
    );
  else
    body = (
      <Box
        sx={{
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" },
        }}
      >
        {columns.map((col) => (
          <Box
            key={col.key}
            component="section"
            aria-labelledby={`board-${col.key}`}
            sx={{
              borderRadius: "14px",
              bgcolor: alpha(col.tone, theme.palette.mode === "light" ? 0.07 : 0.12),
              p: 1.25,
              display: "flex",
              flexDirection: "column",
              minWidth: 0,
            }}
          >
            <Stack
              direction="row"
              sx={{ alignItems: "center", gap: 1, px: 0.75, pt: 0.5, pb: 1.25, color: col.tone }}
            >
              {col.icon}
              <Typography
                id={`board-${col.key}`}
                component="h3"
                sx={{ fontWeight: 700, fontSize: "0.98rem", color: "text.primary" }}
              >
                {t(`dashboard.board.${col.key}`)}
              </Typography>
              <Typography color="text.secondary" sx={{ fontSize: "0.92rem" }}>
                ({col.items.length})
              </Typography>
            </Stack>
            {col.items.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ px: 0.75, pb: 1 }}>
                {t(`dashboard.board.${col.key}Empty`)}
              </Typography>
            ) : (
              <Stack component="ul" spacing={0.75} sx={{ listStyle: "none", m: 0, p: 0 }}>
                {col.items.slice(0, SHOWN).map((r) => {
                  const th = r.therapistId ? byId.get(r.therapistId) : undefined;
                  return (
                    <li key={r.id}>
                      <ButtonBase
                        component={RouterLink}
                        to={reservationsPath}
                        sx={{
                          display: "flex",
                          width: "100%",
                          justifyContent: "flex-start",
                          gap: 1.25,
                          px: 1,
                          py: 0.9,
                          borderRadius: "10px",
                          bgcolor: "background.paper",
                          textAlign: "start",
                          transition: "box-shadow 140ms",
                          "&:hover": { boxShadow: "0 6px 14px -8px rgba(60, 50, 20, 0.4)" },
                          "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main" },
                        }}
                      >
                        {th ? (
                          <TherapistAvatar therapist={th} size={34} />
                        ) : (
                          <Avatar
                            sx={{
                              width: 34,
                              height: 34,
                              fontSize: "0.8rem",
                              fontWeight: 600,
                              bgcolor: alpha(col.tone, 0.18),
                              color: "text.primary",
                            }}
                          >
                            {initials(r.fullName)}
                          </Avatar>
                        )}
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography noWrap sx={{ fontWeight: 600, fontSize: "0.92rem" }}>
                            {r.fullName}
                          </Typography>
                          <Typography noWrap variant="caption" color="text.secondary" component="p">
                            <bdi dir="ltr">{clinicTime(r.scheduledAt)}</bdi>
                            {/* A request has no physiotherapist yet: the time is enough. */}
                            {th && t("dashboard.board.with", { name: th.fullName })}
                          </Typography>
                        </Box>
                      </ButtonBase>
                    </li>
                  );
                })}
              </Stack>
            )}
            {col.items.length > SHOWN && (
              <ButtonBase
                component={RouterLink}
                to={reservationsPath}
                sx={{ mt: 1, py: 0.5, borderRadius: 2, fontSize: "0.88rem", color: "primary.dark" }}
              >
                {t("dashboard.board.viewAll", { count: col.items.length })}
              </ButtonBase>
            )}
          </Box>
        ))}
      </Box>
    );

  return (
    <Panel
      id="dash-board"
      title={t("dashboard.board.title")}
      subtitle={t("dashboard.board.subtitle")}
    >
      {body}
    </Panel>
  );
};
