import { useEffect, useState } from "react";
import { Box, Paper, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { EmptyState } from "@/components/feedback/EmptyState";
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

// The colour of the small dot before each status. Honey marks the one state that
// needs attention at a glance (someone is with a patient right now).
const DOT: Record<Status["kind"], string> = {
  inSession: "warning.main",
  free: "primary.main",
  startsAt: "text.secondary",
  finished: "text.disabled",
  off: "text.disabled",
};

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
    <Paper variant="outlined" component="section" aria-labelledby="dash-team" sx={{ p: 2.25 }}>
      <Typography
        id="dash-team"
        component="h2"
        sx={{ fontSize: "1.05rem", fontWeight: 600, color: "primary.dark", mb: 1 }}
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
      ) : rows.length === 0 ? (
        <EmptyState title={t("dashboard.team.empty")} />
      ) : (
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
          {rows.map(({ th, hours, status }) => (
            <Stack
              key={th.id}
              component="li"
              direction="row"
              sx={{
                gap: 1.5,
                alignItems: "center",
                py: 1.25,
                "& + &": { borderTop: 1, borderColor: "divider" },
                opacity: status.kind === "off" ? 0.85 : 1,
              }}
            >
              {/* A larger portrait in a soft square, like a staff card at the front desk. */}
              <TherapistAvatar
                therapist={th}
                size={56}
                sx={{ borderRadius: "14px", "& img": { objectPosition: "50% 20%" } }}
              />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600, lineHeight: 1.3 }} noWrap>
                  {th.fullName}
                </Typography>
                {/* Today's hours on their own line; on a day off the pill below says it. */}
                {hours && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    component="p"
                    sx={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    <bdi dir="ltr">
                      {hours.start} – {hours.end}
                    </bdi>
                  </Typography>
                )}
                {/* Where they are now, as a small pill in the status colour. */}
                <Stack
                  direction="row"
                  sx={{
                    width: "fit-content",
                    maxWidth: "100%",
                    alignItems: "center",
                    gap: 0.75,
                    mt: 0.5,
                    px: 1,
                    py: 0.2,
                    borderRadius: 999,
                    border: 1,
                    borderColor: DOT[status.kind],
                  }}
                >
                  <Box
                    sx={{
                      width: 7,
                      height: 7,
                      borderRadius: "50%",
                      flexShrink: 0,
                      bgcolor: DOT[status.kind],
                    }}
                  />
                  <Typography
                    variant="caption"
                    sx={{ color: "text.primary", fontWeight: 600 }}
                    noWrap
                  >
                    {label(status)}
                  </Typography>
                </Stack>
              </Box>
            </Stack>
          ))}
        </Box>
      )}
    </Paper>
  );
};
