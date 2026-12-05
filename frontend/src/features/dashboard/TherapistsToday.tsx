import { useEffect, useState } from "react";
import { Box, Paper, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import type { Reservation, Therapist } from "@shared/api-types";
import { TherapistAvatar } from "@/features/therapists/TherapistAvatar";
import { toMinutes } from "@/features/therapists/schedule";
import { useMonthSessions } from "./api";
import { clinicDay, clinicTime } from "@/lib/dates";
import { clinicNow } from "./format";

const SESSION_MINUTES = 45;

type Status =
  | { kind: "inSession"; until: string }
  | { kind: "free"; next?: string }
  | { kind: "startsAt"; time: string }
  | { kind: "finished" }
  | { kind: "off" };

// Minutes since midnight in the clinic for a session's start.
const startMinutes = (r: Reservation) => toMinutes(clinicTime(r.scheduledAt));
const asTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

// Where a physiotherapist is in their day: in a session (and until when), free (and
// their next session), not started yet, done, or not working today.
const statusOf = (
  th: Therapist,
  sessions: Reservation[],
  now: { day: number; minutes: number },
) => {
  const hours = th.schedule.find((h) => h.day === now.day);
  if (!th.isActive || !hours) return { hours: null, status: { kind: "off" } as Status };
  const mine = sessions.filter((r) => r.therapistId === th.id);
  const running = mine.find(
    (r) => startMinutes(r) <= now.minutes && now.minutes < startMinutes(r) + SESSION_MINUTES,
  );
  let status: Status;
  if (running)
    status = { kind: "inSession", until: asTime(startMinutes(running) + SESSION_MINUTES) };
  else if (now.minutes < toMinutes(hours.start)) status = { kind: "startsAt", time: hours.start };
  else if (now.minutes >= toMinutes(hours.end)) status = { kind: "finished" };
  else {
    const next = mine.find((r) => startMinutes(r) > now.minutes);
    status = { kind: "free", next: next ? clinicTime(next.scheduledAt) : undefined };
  }
  return { hours, status };
};

// The order on the panel: busy first, then free, then later today, done, off.
const ORDER: Status["kind"][] = ["inSession", "free", "startsAt", "finished", "off"];

// "Physiotherapists today": each one with their photo, today's hours and what they are
// doing now, worked out from their weekly hours and today's confirmed sessions.
export const TherapistsToday = ({ therapists }: { therapists: Therapist[] }) => {
  const { t } = useTranslation();
  // The statuses depend on the clock, so the panel looks again every minute.
  const [now, setNow] = useState(() => clinicNow());
  useEffect(() => {
    const id = setInterval(() => setNow(clinicNow()), 60_000);
    return () => clearInterval(id);
  }, []);
  const today = clinicDay(new Date());
  // The same request as the calendar's current month, so it is shared, not repeated.
  const month = useMonthSessions(today.slice(0, 7), true);
  const todays = (month.data ?? []).filter(
    (r) => r.status === "accepted" && clinicDay(r.scheduledAt) === today,
  );

  const rows = therapists
    .filter((th) => th.isActive)
    .map((th) => ({ th, ...statusOf(th, todays, now) }))
    .sort((a, b) => ORDER.indexOf(a.status.kind) - ORDER.indexOf(b.status.kind));

  if (rows.length === 0) return null;

  const label = (s: Status) => {
    switch (s.kind) {
      case "inSession":
        return t("dashboard.team.inSession", { time: s.until });
      case "free":
        return s.next ? t("dashboard.team.freeNext", { time: s.next }) : t("dashboard.team.free");
      case "startsAt":
        return t("dashboard.team.startsAt", { time: s.time });
      case "finished":
        return t("dashboard.team.finished");
      case "off":
        return t("dashboard.team.off");
    }
  };

  return (
    <Paper
      variant="outlined"
      component="section"
      aria-labelledby="dash-team"
      sx={{ p: { xs: 2, md: 2.5 } }}
    >
      <Typography
        id="dash-team"
        component="h2"
        sx={{ fontSize: "1.15rem", fontWeight: 600, color: "primary.dark", mb: 2 }}
      >
        {t("dashboard.team.title")}
      </Typography>
      {/* The statuses come from today's sessions: until they arrive, everyone would
          look free, so wait for them, and say so when they can't be loaded. */}
      {month.isPending ? (
        <LoadingState label={t("common.loading")} minHeight={120} />
      ) : month.isError && !month.data ? (
        <ErrorState
          title={t("dashboard.team.error")}
          retryLabel={t("dashboard.retry")}
          onRetry={() => void month.refetch()}
        />
      ) : (
        // A card for each physiotherapist: photo, today's hours, and where they are now.
        <Box
          component="ul"
          sx={{
            listStyle: "none",
            m: 0,
            p: 0,
            display: "grid",
            gap: 1.5,
            gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))",
          }}
        >
          {rows.map(({ th, hours, status }) => {
            const busy = status.kind === "inSession";
            const chip = busy
              ? "warning.main"
              : status.kind === "free"
                ? "primary.main"
                : "text.disabled";
            return (
              <Box
                key={th.id}
                component="li"
                sx={{
                  borderRadius: "14px",
                  border: 1,
                  borderColor: "divider",
                  p: 1.5,
                  display: "flex",
                  flexDirection: "column",
                  gap: 1,
                  opacity: status.kind === "off" ? 0.65 : 1,
                }}
              >
                <TherapistAvatar
                  therapist={th}
                  size={64}
                  // Portraits: keep the face in the frame however wide the card is.
                  sx={{
                    borderRadius: "12px",
                    width: "100%",
                    height: { xs: 150, sm: 110 },
                    fontSize: 28,
                    "& img": { objectPosition: "50% 22%" },
                  }}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 700, lineHeight: 1.3 }} noWrap>
                    {th.fullName}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {hours ? (
                      <bdi dir="ltr">
                        {hours.start} – {hours.end}
                      </bdi>
                    ) : (
                      t("dashboard.team.noHours")
                    )}
                  </Typography>
                </Box>
                {/* Where they are now, as a small coloured pill. */}
                <Stack
                  direction="row"
                  sx={{
                    alignSelf: "flex-start",
                    alignItems: "center",
                    gap: 0.75,
                    px: 1,
                    py: 0.25,
                    borderRadius: 999,
                    border: 1,
                    borderColor: chip,
                  }}
                >
                  <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: chip }} />
                  <Typography variant="caption" sx={{ fontWeight: 600 }} noWrap>
                    {label(status)}
                  </Typography>
                </Stack>
              </Box>
            );
          })}
        </Box>
      )}
    </Paper>
  );
};
