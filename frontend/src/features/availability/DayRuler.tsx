import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { TodayOverview } from "@shared/api-types";
import { clinicMinutes, clinicTime } from "./clinicTime";

type Session = TodayOverview["sessions"][number];
type SessionState = Session["state"];

// The clinic day on the ruler, 08:00 to 19:00, in minutes since midnight.
const DAY_START = 8 * 60;
const DAY_END = 19 * 60;
const DAY_LENGTH = DAY_END - DAY_START;
const HOURS = Array.from({ length: 12 }, (_, i) => 8 + i); // 8 ... 19

const MARK_HEIGHT = 6; // px, one row of sessions
const MARK_GAP = 3; // px between rows

const STATES: SessionState[] = ["running", "upcoming", "done"];

const stateColor: Record<SessionState, string> = {
  done: "text.disabled",
  running: "primary.main",
  upcoming: "warning.main",
};

// Minutes since 08:00 as a percentage along the day, kept between 0 and 100.
const percentOfMinutes = (minutes: number) =>
  Math.min(100, Math.max(0, ((minutes - DAY_START) / DAY_LENGTH) * 100));
const percentOf = (iso: string) => percentOfMinutes(clinicMinutes(iso));

// Several physiotherapists can have sessions at the same time, so sessions that overlap
// go on separate rows: each one takes the first row that is free by its start.
const toRows = (sessions: Session[]) => {
  const rowEnds: string[] = []; // when the last session on each row ends
  return sessions.map((session) => {
    let row = rowEnds.findIndex((end) => end <= session.startsAt);
    if (row === -1) row = rowEnds.length;
    rowEnds[row] = session.endsAt;
    return { session, row };
  });
};

// Today as a ruler from 08:00 to 19:00, like a page of the clinic's appointment book:
// a tick for every hour, today's sessions as thin marks above the line, and a honey
// dot for "now". It sits straight on the section's background, with no box around it.
// In Arabic it runs from right to left (the theme flips the transforms too).
export const DayRuler = ({ overview }: { overview: TodayOverview }) => {
  const { t } = useTranslation();
  const placed = toRows(overview.sessions);
  const rows = Math.max(1, ...placed.map((item) => item.row + 1));
  const marksHeight = rows * MARK_HEIGHT + (rows - 1) * MARK_GAP;
  const now = percentOf(overview.now);
  const showNow = now > 0 && now < 100;

  return (
    <Box>
      <Box
        role="img"
        aria-label={t("availability.rulerLabel")}
        sx={{ position: "relative", height: marksHeight + 10 + 22, mx: 1 }}
      >
        {/* Sessions, above the line. */}
        {placed.map(({ session, row }) => {
          const start = percentOf(session.startsAt);
          const end = percentOf(session.endsAt);
          return (
            <Box
              key={`${session.startsAt}-${row}`}
              title={`${clinicTime(session.startsAt)} - ${clinicTime(session.endsAt)}`}
              sx={{
                position: "absolute",
                bottom: 32 + row * (MARK_HEIGHT + MARK_GAP),
                height: MARK_HEIGHT,
                insetInlineStart: `${start}%`,
                width: `${end - start}%`,
                borderRadius: 3,
                bgcolor: stateColor[session.state],
              }}
            />
          );
        })}

        {/* The line of the day. */}
        <Box
          sx={{
            position: "absolute",
            insetInline: 0,
            bottom: 28,
            height: "1px",
            bgcolor: "text.secondary",
            opacity: 0.5,
          }}
        />

        {/* A tick and its hour for every hour; on phones only every other hour is written. */}
        {HOURS.map((hour) => (
          <Box
            key={hour}
            sx={{
              position: "absolute",
              bottom: 0,
              insetInlineStart: `${percentOfMinutes(hour * 60)}%`,
              transform: "translateX(-50%)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            <Box sx={{ width: "1px", height: 6, bgcolor: "text.secondary", opacity: 0.5 }} />
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                mt: 0.5,
                lineHeight: 1.6,
                fontVariantNumeric: "tabular-nums",
                display: { xs: hour % 2 === 0 ? "block" : "none", sm: "block" },
              }}
            >
              <bdi dir="ltr">{String(hour).padStart(2, "0")}</bdi>
            </Typography>
          </Box>
        ))}

        {/* Now: a honey dot on the line. */}
        {showNow && (
          <Box
            title={clinicTime(overview.now)}
            sx={{
              position: "absolute",
              bottom: 28 - 5,
              insetInlineStart: `${now}%`,
              transform: "translateX(-50%)",
              width: 11,
              height: 11,
              borderRadius: "50%",
              bgcolor: "warning.main",
              boxShadow: (th) => `0 0 0 3px ${th.palette.action.selected}`,
            }}
          />
        )}
      </Box>

      {/* What each colour means, and the honey dot. */}
      <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 2.5, rowGap: 0.5, mt: 1.5 }}>
        {STATES.map((state) => (
          <Box key={state} sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
            <Box sx={{ width: 14, height: 6, borderRadius: 3, bgcolor: stateColor[state] }} />
            <Typography variant="body2" color="text.secondary">
              {t(`availability.states.${state}`)}
            </Typography>
          </Box>
        ))}
        {showNow && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
            <Box sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: "warning.main" }} />
            <Typography variant="body2" color="text.secondary">
              {t("availability.now", { time: clinicTime(overview.now) })}
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
};
