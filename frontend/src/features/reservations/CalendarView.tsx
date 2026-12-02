import { useState } from "react";
import { Box, ButtonBase, IconButton, Stack, Typography, useTheme } from "@mui/material";
import { alpha, type Theme } from "@mui/material/styles";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Reservation, Therapist } from "@shared/api-types";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { clinicMinutes } from "@/features/availability/clinicTime";
import { clinicDay, clinicTime } from "@/features/dashboard/format";
import { TherapistAvatar } from "@/features/therapists/TherapistAvatar";
import { toMinutes } from "@/features/therapists/schedule";
import { useReservations } from "./api";

const OPEN = 8 * 60; // the clinic opens at 08:00
const CLOSE = 19 * 60; // and closes at 19:00
const SESSION = 45; // minutes
const ROW = 20; // pixels for a quarter of an hour
const GUTTER = 64; // the hours column
const px = (minutes: number) => ((minutes - OPEN) / 15) * ROW;
const HOURS = Array.from({ length: (CLOSE - OPEN) / 60 }, (_, i) => OPEN / 60 + i);
const hhmm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// Each physiotherapist keeps one colour from the site's own palette (olive, sage,
// clay and slate), so their sessions are easy to tell apart at a glance. Honey is left
// out: it means "waiting" across the site.
const TONES = [
  { fill: "#dfe8cc", ink: "#33461a", bar: "#4f6a2a", night: "#a9c27a" }, // olive
  { fill: "#d3e5e0", ink: "#1f403a", bar: "#3e6b63", night: "#8fc3b8" }, // sage
  { fill: "#f0d9cf", ink: "#5c3022", bar: "#a0583f", night: "#dba18c" }, // clay
  { fill: "#dbe0ec", ink: "#283553", bar: "#4c5f8a", night: "#a7b5d8" }, // slate
];
const toneSx = (index: number, theme: Theme) => {
  const tone = TONES[index % TONES.length]!;
  return theme.palette.mode === "light"
    ? { bg: tone.fill, ink: tone.ink, bar: tone.bar }
    : { bg: alpha(tone.night, 0.18), ink: tone.night, bar: tone.night };
};

// "YYYY-MM-DD" one day later or earlier, and its day of the week (0 = Sunday).
const shiftDay = (day: string, by: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
};
const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();

// Sessions that overlap in one column sit side by side: each gets a lane, and the
// column is split into as many lanes as it needs.
const withLanes = (list: Reservation[]) => {
  const sorted = [...list].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const ends: number[] = [];
  const placed = sorted.map((r) => {
    const start = clinicMinutes(r.scheduledAt);
    let lane = ends.findIndex((end) => end <= start);
    if (lane === -1) lane = ends.length;
    ends[lane] = start + SESSION;
    return { r, start, lane };
  });
  return { placed, lanes: Math.max(1, ends.length) };
};

interface CalendarViewProps {
  therapists: Therapist[];
  onOpen?: (r: Reservation) => void; // staff who may manage open a session from here
}

// One clinic day as a calendar, like a page of the front desk's book: the hours down
// the side, a column for each active physiotherapist in their own colour, and a first
// column for requests nobody has taken yet, drawn as dashed outlines because they are
// not sessions yet. Declined and cancelled ones are left out. Hours a physiotherapist
// doesn't work are shaded.
export const CalendarView = ({ therapists, onOpen }: CalendarViewProps) => {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const isRtl = theme.direction === "rtl";
  const light = theme.palette.mode === "light";
  const today = clinicDay(new Date());
  const [day, setDay] = useState(today);
  const list = useReservations({
    page: 1,
    limit: 100,
    status: "",
    therapistId: "",
    from: day,
    to: day,
  });

  const active = therapists.filter((th) => th.isActive);
  const sessions = (list.data?.data ?? []).filter(
    (r) => r.status === "pending" || r.status === "accepted",
  );
  const columns: { id: string; therapist?: Therapist; tone?: number; items: Reservation[] }[] = [
    { id: "none", items: sessions.filter((r) => r.status === "pending") },
    ...active.map((th, i) => ({
      id: th.id,
      therapist: th,
      tone: i,
      items: sessions.filter((r) => r.therapistId === th.id && r.status === "accepted"),
    })),
  ];

  const locale = i18n.language === "ar" ? "ar-u-nu-latn" : "en-GB";
  const dateOf = (opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...opts, timeZone: "UTC" }).format(
      new Date(`${day}T00:00:00Z`),
    );
  const Back = isRtl ? ChevronRight : ChevronLeft;
  const Forward = isRtl ? ChevronLeft : ChevronRight;

  // Now, as a honey line with a dot, when the day shown is today and the clinic is open.
  const nowMinutes = clinicMinutes(new Date().toISOString());
  const showNow = day === today && nowMinutes > OPEN && nowMinutes < CLOSE;
  const height = px(CLOSE);
  const line = theme.palette.divider;
  const offHours = light ? "rgba(120, 104, 70, 0.07)" : "rgba(0, 0, 0, 0.25)";
  const sessionCount = sessions.filter((r) => r.status === "accepted").length;
  const waitingCount = sessions.length - sessionCount;

  const arrow = {
    width: 36,
    height: 36,
    bgcolor: "action.selected",
    color: "primary.dark",
    "&:hover": { bgcolor: "primary.main", color: "primary.contrastText" },
  };

  let body;
  if (list.isPending) body = <LoadingState label={t("common.loading")} />;
  else if (list.isError)
    body = (
      <ErrorState
        title={t("reservationsAdmin.errors.load")}
        retryLabel={t("reservationsAdmin.retry")}
        onRetry={() => void list.refetch()}
      />
    );
  else if (weekday(day) === 5) body = <EmptyState title={t("reservationsAdmin.calendar.closed")} />;
  else
    body = (
      // Phones: the columns keep a readable width and the calendar scrolls sideways
      // inside its own box, with the hours pinned at the side.
      <Box sx={{ overflowX: "auto" }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: `${GUTTER}px repeat(${columns.length}, minmax(170px, 1fr))`,
            minWidth: GUTTER + columns.length * 170,
          }}
        >
          {/* Column heads: the physiotherapist with their photo and today's hours. */}
          <Box
            sx={{
              position: "sticky",
              insetInlineStart: 0,
              zIndex: 2,
              bgcolor: "background.paper",
              borderBottom: `1px solid ${line}`,
            }}
          />
          {columns.map((col) => {
            const hours = col.therapist?.schedule.find((s) => s.day === weekday(day));
            const tone = col.tone !== undefined ? toneSx(col.tone, theme) : null;
            return (
              <Stack
                key={col.id}
                direction="row"
                spacing={1.25}
                sx={{
                  alignItems: "center",
                  px: 1.5,
                  py: 1.5,
                  borderBottom: `1px solid ${line}`,
                  borderInlineStart: `1px solid ${line}`,
                  minWidth: 0,
                  // A strip of the physiotherapist's colour along the top.
                  boxShadow: tone ? `inset 0 3px 0 ${tone.bar}` : "none",
                }}
              >
                {col.therapist ? (
                  <TherapistAvatar therapist={col.therapist} size={38} />
                ) : (
                  <Box
                    sx={{
                      width: 38,
                      height: 38,
                      borderRadius: "50%",
                      border: "2px dashed",
                      borderColor: "warning.main",
                      flexShrink: 0,
                    }}
                  />
                )}
                <Box sx={{ minWidth: 0 }}>
                  <Typography
                    noWrap
                    sx={{ fontWeight: 700, fontSize: "0.95rem", lineHeight: 1.25 }}
                  >
                    {col.therapist
                      ? col.therapist.fullName
                      : t("reservationsAdmin.calendar.waiting")}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap component="p">
                    {col.therapist ? (
                      hours ? (
                        <bdi dir="ltr">{`${hours.start} – ${hours.end}`}</bdi>
                      ) : (
                        t("reservationsAdmin.calendar.dayOff")
                      )
                    ) : (
                      t("reservationsAdmin.calendar.waitingCount", { count: col.items.length })
                    )}
                  </Typography>
                </Box>
              </Stack>
            );
          })}

          {/* The hours down the side. */}
          <Box
            sx={{
              position: "sticky",
              insetInlineStart: 0,
              zIndex: 2,
              height,
              bgcolor: "background.paper",
            }}
          >
            {HOURS.map((h) => (
              <Typography
                key={h}
                sx={{
                  position: "absolute",
                  top: px(h * 60) - 8,
                  insetInlineEnd: 10,
                  fontSize: "0.78rem",
                  color: "text.secondary",
                  fontVariantNumeric: "tabular-nums",
                  ...(h === OPEN / 60 && { top: 4 }),
                }}
              >
                <bdi dir="ltr">{hhmm(h * 60)}</bdi>
              </Typography>
            ))}
          </Box>

          {columns.map((col) => {
            const { placed, lanes } = withLanes(col.items);
            const hours = col.therapist?.schedule.find((s) => s.day === weekday(day));
            const start = hours ? toMinutes(hours.start) : CLOSE;
            const end = hours ? toMinutes(hours.end) : CLOSE;
            const tone = col.tone !== undefined ? toneSx(col.tone, theme) : null;
            return (
              <Box
                key={col.id}
                sx={{
                  position: "relative",
                  height,
                  borderInlineStart: `1px solid ${line}`,
                  // A line at every hour and a dotted one at the half hour.
                  backgroundImage: `linear-gradient(to bottom, ${line} 1px, transparent 1px), linear-gradient(to bottom, transparent ${ROW * 2}px, ${alpha(line, 0.5)} ${ROW * 2}px, ${alpha(line, 0.5)} ${ROW * 2 + 1}px, transparent ${ROW * 2 + 1}px)`,
                  backgroundSize: `100% ${ROW * 4}px`,
                }}
              >
                {/* Hours this physiotherapist doesn't work: shaded stone. */}
                {col.therapist && (
                  <>
                    <Box
                      aria-hidden
                      sx={{
                        position: "absolute",
                        insetInline: 0,
                        top: 0,
                        height: px(start),
                        bgcolor: offHours,
                      }}
                    />
                    <Box
                      aria-hidden
                      sx={{
                        position: "absolute",
                        insetInline: 0,
                        top: px(end),
                        bottom: 0,
                        bgcolor: offHours,
                      }}
                    />
                  </>
                )}
                {placed.map(({ r, start: s, lane }) => {
                  const width = 100 / lanes;
                  const time = (
                    <bdi dir="ltr">{`${clinicTime(r.scheduledAt)} – ${hhmm(s + SESSION)}`}</bdi>
                  );
                  return (
                    <ButtonBase
                      key={r.id}
                      onClick={onOpen ? () => onOpen(r) : undefined}
                      disabled={!onOpen}
                      aria-label={`${clinicTime(r.scheduledAt)} ${r.fullName}, ${t(`reservationsAdmin.statuses.${r.status}`)}`}
                      sx={{
                        position: "absolute",
                        top: px(s) + 2,
                        height: (SESSION / 15) * ROW - 4,
                        insetInlineStart: `calc(${lane * width}% + 4px)`,
                        width: `calc(${width}% - 8px)`,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-start",
                        justifyContent: "flex-start",
                        textAlign: "start",
                        overflow: "hidden",
                        borderRadius: "10px",
                        px: 1.25,
                        py: 0.75,
                        transition: "transform 140ms ease-out, box-shadow 140ms ease-out",
                        "&:hover": {
                          transform: "translateY(-1px)",
                          boxShadow: "0 6px 14px -6px rgba(60, 50, 20, 0.35)",
                        },
                        "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main" },
                        ...(tone
                          ? {
                              // A session: the physiotherapist's colour, a bar of it at the start.
                              bgcolor: tone.bg,
                              color: tone.ink,
                              borderInlineStart: `4px solid ${tone.bar}`,
                            }
                          : {
                              // A request: only an outline, because nothing is booked yet.
                              bgcolor: "background.paper",
                              color: "warning.dark",
                              border: "1.5px dashed",
                              borderColor: "warning.main",
                            }),
                        "&.Mui-disabled": { color: tone ? tone.ink : "warning.dark" },
                      }}
                    >
                      <Typography
                        sx={{
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          lineHeight: 1.3,
                          fontVariantNumeric: "tabular-nums",
                          opacity: 0.85,
                        }}
                      >
                        {time}
                      </Typography>
                      <Typography
                        noWrap
                        sx={{
                          fontSize: "0.88rem",
                          fontWeight: 600,
                          lineHeight: 1.3,
                          maxWidth: "100%",
                        }}
                      >
                        {r.fullName}
                      </Typography>
                    </ButtonBase>
                  );
                })}
                {showNow && (
                  <Box
                    aria-hidden
                    sx={{
                      position: "absolute",
                      insetInline: 0,
                      top: px(nowMinutes),
                      borderTop: "2px solid",
                      borderColor: "warning.main",
                      pointerEvents: "none",
                      zIndex: 1,
                    }}
                  />
                )}
              </Box>
            );
          })}
        </Box>
      </Box>
    );

  return (
    <Box
      sx={{
        bgcolor: "background.paper",
        borderRadius: "20px",
        border: 1,
        borderColor: "divider",
        boxShadow: "0 24px 48px -32px rgba(60, 50, 20, 0.45)",
        overflow: "hidden",
      }}
    >
      {/* The day in large type, the counts under it, and the arrows. */}
      <Stack
        direction="row"
        sx={{
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
          px: { xs: 2, md: 3 },
          py: 2.25,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Box sx={{ flex: 1, minWidth: 200 }} aria-live="polite">
          <Typography
            sx={{ color: "warning.dark", fontWeight: 600, fontSize: "0.85rem", mb: 0.25 }}
          >
            {day === today ? t("reservationsAdmin.calendar.today") : dateOf({ weekday: "long" })}
          </Typography>
          <Typography
            component="h2"
            sx={{
              fontFamily: '"Redaction", "Amiri", serif',
              fontSize: { xs: "1.6rem", md: "2rem" },
              lineHeight: 1.1,
              color: "primary.dark",
            }}
          >
            {dateOf({ day: "numeric", month: "long" })}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {t("reservationsAdmin.calendar.counts", {
              sessions: sessionCount,
              waiting: waitingCount,
            })}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          {day !== today && (
            <ButtonBase
              onClick={() => setDay(today)}
              sx={{
                px: 1.75,
                height: 36,
                borderRadius: 999,
                border: 1,
                borderColor: "divider",
                fontWeight: 600,
                color: "primary.dark",
                "&:hover": { bgcolor: "action.hover" },
              }}
            >
              {t("reservationsAdmin.calendar.backToToday")}
            </ButtonBase>
          )}
          <IconButton
            aria-label={t("reservationsAdmin.calendar.prev")}
            onClick={() => setDay((d) => shiftDay(d, -1))}
            sx={arrow}
          >
            <Back size={20} />
          </IconButton>
          <IconButton
            aria-label={t("reservationsAdmin.calendar.next")}
            onClick={() => setDay((d) => shiftDay(d, 1))}
            sx={arrow}
          >
            <Forward size={20} />
          </IconButton>
        </Stack>
      </Stack>
      {body}
    </Box>
  );
};
