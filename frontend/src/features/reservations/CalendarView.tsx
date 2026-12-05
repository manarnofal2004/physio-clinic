import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Box,
  ButtonBase,
  IconButton,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  Unstable_TrapFocus as TrapFocus,
  useTheme,
} from "@mui/material";
import { alpha, type Theme } from "@mui/material/styles";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Reservation, Therapist, WorkingHours } from "@shared/api-types";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { clinicMinutes } from "@/features/availability/clinicTime";
import { clinicDay, clinicTime } from "@/lib/dates";
import { TherapistAvatar } from "@/features/therapists/TherapistAvatar";
import { toMinutes } from "@/features/therapists/schedule";
import { useCalendarSessions } from "./api";

const OPEN = 8 * 60; // the clinic opens at 08:00
const CLOSE = 19 * 60; // and closes at 19:00
const SESSION = 45; // minutes
const ROW = 16; // pixels for a quarter of an hour
const GUTTER = 64; // the hours column
const px = (minutes: number) => ((minutes - OPEN) / 15) * ROW;
const HOURS = Array.from({ length: (CLOSE - OPEN) / 60 }, (_, i) => OPEN / 60 + i);
const hhmm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// What kind of visit a block is, each in a colour from the site's palette, like the
// treatment types on a front desk calendar. Honey is kept for "waiting" everywhere.
type Kind = "first" | "patient" | "moved" | "waiting";
const KINDS: Kind[] = ["first", "patient", "moved", "waiting"];
const TONES: Record<Exclude<Kind, "waiting">, { fill: string; ink: string; night: string }> = {
  first: { fill: "#c4d8a0", ink: "#2c3d14", night: "#a9c27a" }, // olive: booked from the site
  patient: { fill: "#a9d3c6", ink: "#15362f", night: "#8fc3b8" }, // sage: a patient's own booking
  moved: { fill: "#e9b8a2", ink: "#4e2416", night: "#dba18c" }, // clay: moved by the clinic
};
const kindOf = (r: Reservation): Kind =>
  r.status === "pending"
    ? "waiting"
    : r.previousScheduledAt
      ? "moved"
      : r.userId
        ? "patient"
        : "first";
const toneOf = (kind: Kind, theme: Theme) => {
  const light = theme.palette.mode === "light";
  if (kind === "waiting")
    return {
      bg: light ? "#f6dfa8" : alpha(theme.palette.warning.main, 0.16),
      ink: theme.palette.warning.dark,
      edge: theme.palette.warning.main,
    };
  const tone = TONES[kind];
  return light
    ? { bg: tone.fill, ink: tone.ink, edge: alpha(tone.ink, 0.35) }
    : { bg: alpha(tone.night, 0.18), ink: tone.night, edge: alpha(tone.night, 0.4) };
};

// "YYYY-MM-DD" days: one later or earlier, the day of the week (0 = Sunday), and the
// Sunday of its week (the clinic works Sunday to Thursday).
const shiftDay = (day: string, by: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
};
const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();
const weekStart = (day: string) => shiftDay(day, -weekday(day));
const WORK_DAYS = [0, 1, 2, 3, 4];

// Sessions that overlap in one column sit side by side: each gets a lane.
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

interface Column {
  key: string;
  head: ReactNode;
  items: Reservation[];
  // Working hours to shade around: undefined = no shading, null = not working at all.
  hours?: WorkingHours | null;
}

interface CalendarViewProps {
  therapists: Therapist[];
  therapistsFailed?: boolean; // the physiotherapists didn't load: say so, don't look empty
  onRetryTherapists?: () => void;
  onOpen?: (r: Reservation) => void; // staff who may manage open a session from here
  // A dialog opened from the calendar is on top: full screen lets go of the keyboard
  // (focus and Escape) until it closes.
  paused?: boolean;
}

// The front desk's calendar. "Day": a column for each active physiotherapist and one
// for requests nobody has taken yet. "Week": one physiotherapist, picked from the
// staff list beside it, Sunday to Thursday. Blocks are coloured by the kind of visit
// (legend underneath); requests are dashed honey because they are not sessions yet.
// Hours a physiotherapist doesn't work are hatched.
export const CalendarView = ({
  therapists,
  therapistsFailed,
  onRetryTherapists,
  onOpen,
  paused = false,
}: CalendarViewProps) => {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const isRtl = theme.direction === "rtl";
  const today = clinicDay(new Date());
  const [day, setDay] = useState(today);
  const [mode, setMode] = useState<"day" | "week">("day");
  // Full screen: the calendar covers the whole window, for a busy day at the desk.
  // Escape (or the same button) brings it back into the page.
  const [full, setFull] = useState(false);
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      // While a dialog is open, Escape belongs to the dialog.
      if (e.key === "Escape" && !paused) setFull(false);
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [full, paused]);
  const first = mode === "week" ? weekStart(day) : day;
  const last = mode === "week" ? shiftDay(first, 4) : day;
  const list = useCalendarSessions(first, last);
  const sessions = list.data ?? [];
  // Active physiotherapists, and any inactive one who still has sessions on the page.
  const withSessions = new Set((list.data ?? []).map((r) => r.therapistId));
  const active = therapists.filter((th) => th.isActive || withSessions.has(th.id));
  const [picked, setPicked] = useState<string | null>(null);
  const person = active.find((th) => th.id === picked) ?? active[0];

  const locale = i18n.language === "ar" ? "ar-u-nu-latn" : "en-GB";
  const fmt = (d: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...opts, timeZone: "UTC" }).format(
      new Date(`${d}T00:00:00Z`),
    );
  const Back = isRtl ? ChevronRight : ChevronLeft;
  const Forward = isRtl ? ChevronLeft : ChevronRight;
  const line = theme.palette.divider;
  const hatch = `repeating-linear-gradient(135deg, ${alpha(theme.palette.text.primary, 0.06)} 0 2px, transparent 2px 9px)`;

  const headCell = (avatar: ReactNode, title: ReactNode, sub: ReactNode, badge?: number) => (
    <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", minWidth: 0 }}>
      {avatar}
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography noWrap sx={{ fontWeight: 700, fontSize: "0.92rem", lineHeight: 1.25 }}>
          {title}
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap component="p">
          {sub}
        </Typography>
      </Box>
      {badge !== undefined && badge > 0 && (
        <Box
          sx={{
            minWidth: 24,
            height: 24,
            px: 0.75,
            borderRadius: 999,
            bgcolor: alpha(theme.palette.warning.main, 0.22),
            color: "text.primary",
            fontSize: "0.78rem",
            fontWeight: 700,
            display: "grid",
            placeItems: "center",
          }}
        >
          {badge}
        </Box>
      )}
    </Stack>
  );

  let columns: Column[] = [];
  if (mode === "day") {
    columns = [
      {
        key: "none",
        head: headCell(
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: "50%",
              border: "2px dashed",
              borderColor: "warning.main",
              flexShrink: 0,
            }}
          />,
          t("reservationsAdmin.calendar.waiting"),
          t("reservationsAdmin.calendar.waitingCount", {
            count: sessions.filter((r) => r.status === "pending").length,
          }),
        ),
        items: sessions.filter((r) => r.status === "pending"),
      },
      ...active.map((th) => {
        const hours = th.schedule.find((s) => s.day === weekday(day)) ?? null;
        return {
          key: th.id,
          head: headCell(
            <TherapistAvatar therapist={th} size={36} />,
            th.fullName,
            hours ? (
              <bdi dir="ltr">{`${hours.start} – ${hours.end}`}</bdi>
            ) : (
              t("reservationsAdmin.calendar.dayOff")
            ),
          ),
          items: sessions.filter((r) => r.therapistId === th.id && r.status === "accepted"),
          hours,
        };
      }),
    ];
  } else if (person) {
    columns = WORK_DAYS.map((wd) => {
      const d = shiftDay(first, wd);
      const items = sessions.filter(
        (r) => clinicDay(r.scheduledAt) === d && r.therapistId === person.id,
      );
      const hours = person.schedule.find((s) => s.day === wd) ?? null;
      return {
        key: d,
        head: headCell(
          null,
          <Box component="span" sx={{ color: d === today ? "warning.dark" : "inherit" }}>
            {fmt(d, { weekday: "long" })}
          </Box>,
          fmt(d, { day: "numeric", month: "short" }),
          items.length,
        ),
        items,
        hours,
      };
    });
  }

  // Now: a honey line with a dot, on today's column (or every column on the day view).
  const nowMinutes = clinicMinutes(new Date().toISOString());
  const nowOpen = nowMinutes > OPEN && nowMinutes < CLOSE;
  const height = px(CLOSE);

  // When a day or week opens, scroll to the first session (or to now on today), so
  // the busy part is in view without scrolling by hand.
  const scroller = useRef<HTMLDivElement>(null);
  const firstStart = Math.min(
    ...columns.flatMap((c) => c.items.map((r) => clinicMinutes(r.scheduledAt))),
    nowOpen && (mode === "day" ? day === today : true) ? nowMinutes : CLOSE,
  );
  const scrollTo = firstStart < CLOSE ? Math.max(0, px(firstStart) - ROW * 2) : 0;
  const gridReady = Boolean(list.data);
  // Once per day, week or physiotherapist shown: after that the visitor's own scrolling
  // stays, even as "now" moves on with the clock.
  const viewKey = `${mode}|${first}|${person?.id ?? ""}`;
  const scrolledFor = useRef("");
  useEffect(() => {
    if (!gridReady || scrolledFor.current === viewKey) return;
    // After the grid is drawn, or the scroll has nothing to move yet.
    const id = requestAnimationFrame(() => {
      scrolledFor.current = viewKey;
      scroller.current?.scrollTo({ top: scrollTo, behavior: "smooth" });
    });
    return () => cancelAnimationFrame(id);
  }, [gridReady, viewKey, scrollTo]);

  const counts = KINDS.filter((k) => mode === "day" || k !== "waiting").map((k) => ({
    kind: k,
    count: sessions.filter(
      (r) => kindOf(r) === k && (mode === "day" || r.therapistId === person?.id),
    ).length,
  }));

  let grid;
  if (list.isPending) grid = <LoadingState label={t("common.loading")} />;
  else if (list.isError)
    grid = (
      <ErrorState
        title={t("reservationsAdmin.errors.load")}
        retryLabel={t("reservationsAdmin.retry")}
        onRetry={() => void list.refetch()}
      />
    );
  else if (therapistsFailed)
    grid = (
      <ErrorState
        title={t("reservationsAdmin.calendar.therapistsFailed")}
        retryLabel={t("reservationsAdmin.retry")}
        onRetry={onRetryTherapists}
      />
    );
  else if (mode === "day" && (weekday(day) === 5 || weekday(day) === 6))
    grid = <EmptyState title={t("reservationsAdmin.calendar.closed")} />;
  else
    grid = (
      // The calendar scrolls inside its own frame, so the page itself doesn't: the
      // heads stay at the top and the hours at the side.
      <Box
        ref={scroller}
        sx={{
          overflow: "auto",
          maxHeight: full
            ? "calc(100svh - 150px)"
            : { xs: "70svh", md: "max(260px, calc(100svh - 420px))" },
        }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: `${GUTTER}px repeat(${columns.length}, minmax(160px, 1fr))`,
            minWidth: GUTTER + columns.length * 160,
          }}
        >
          <Box
            sx={{
              position: "sticky",
              insetInlineStart: 0,
              top: 0,
              zIndex: 4,
              bgcolor: "background.paper",
              borderBottom: `1px solid ${line}`,
            }}
          />
          {columns.map((col) => (
            <Box
              key={col.key}
              sx={{
                position: "sticky",
                top: 0,
                zIndex: 3,
                bgcolor: "background.paper",
                px: 1.25,
                py: 0.75,
                borderBottom: `1px solid ${line}`,
                borderInlineStart: `1px solid ${line}`,
                minWidth: 0,
                ...(mode === "week" &&
                  col.key === today && {
                    boxShadow: `inset 0 3px 0 ${theme.palette.warning.main}`,
                  }),
              }}
            >
              {col.head}
            </Box>
          ))}

          {/* The hours down the side, pinned while the columns scroll on phones. */}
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
                  top: h * 60 === OPEN ? 4 : px(h * 60) - 8,
                  insetInlineEnd: 10,
                  fontSize: "0.78rem",
                  color: "text.secondary",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                <bdi dir="ltr">{hhmm(h * 60)}</bdi>
              </Typography>
            ))}
          </Box>

          {columns.map((col) => {
            const { placed, lanes } = withLanes(col.items);
            const start = col.hours ? toMinutes(col.hours.start) : CLOSE;
            const end = col.hours ? toMinutes(col.hours.end) : CLOSE;
            const isToday = mode === "day" ? day === today : col.key === today;
            return (
              <Box
                key={col.key}
                sx={{
                  position: "relative",
                  height,
                  borderInlineStart: `1px solid ${line}`,
                  bgcolor:
                    mode === "week" && col.key === today
                      ? alpha(theme.palette.warning.main, 0.04)
                      : undefined,
                  // A line at every hour and a fainter one at the half hour.
                  backgroundImage: `linear-gradient(to bottom, ${line} 1px, transparent 1px), linear-gradient(to bottom, transparent ${ROW * 2}px, ${alpha(line, 0.5)} ${ROW * 2}px, ${alpha(line, 0.5)} ${ROW * 2 + 1}px, transparent ${ROW * 2 + 1}px)`,
                  backgroundSize: `100% ${ROW * 4}px`,
                }}
              >
                {col.hours !== undefined && (
                  <>
                    <Box
                      aria-hidden
                      sx={{
                        position: "absolute",
                        insetInline: 0,
                        top: 0,
                        height: px(start),
                        background: hatch,
                      }}
                    />
                    <Box
                      aria-hidden
                      sx={{
                        position: "absolute",
                        insetInline: 0,
                        top: px(end),
                        bottom: 0,
                        background: hatch,
                      }}
                    />
                  </>
                )}
                {placed.map(({ r, start: s, lane }) => {
                  const width = 100 / lanes;
                  const kind = kindOf(r);
                  const tone = toneOf(kind, theme);
                  return (
                    <ButtonBase
                      key={r.id}
                      onClick={onOpen ? () => onOpen(r) : undefined}
                      disabled={!onOpen}
                      aria-label={`${clinicTime(r.scheduledAt)} ${r.fullName}, ${t(`reservationsAdmin.calendar.kinds.${kind}`)}`}
                      sx={{
                        position: "absolute",
                        top: px(s) + 1,
                        height: (SESSION / 15) * ROW - 2,
                        insetInlineStart: `calc(${lane * width}% + 2px)`,
                        width: `calc(${width}% - 4px)`,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-start",
                        justifyContent: "flex-start",
                        textAlign: "start",
                        overflow: "hidden",
                        borderRadius: "6px",
                        px: 0.75,
                        py: 0.25,
                        bgcolor: tone.bg,
                        color: tone.ink,
                        border: kind === "waiting" ? "1.5px dashed" : "1px solid",
                        borderColor: tone.edge,
                        transition: "transform 140ms ease-out, box-shadow 140ms ease-out",
                        "&:hover": {
                          transform: "translateY(-1px)",
                          boxShadow: "0 6px 14px -6px rgba(60, 50, 20, 0.35)",
                          zIndex: 1,
                        },
                        "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main" },
                        "&.Mui-disabled": { color: tone.ink },
                      }}
                    >
                      <Typography
                        noWrap
                        sx={{
                          fontSize: "0.68rem",
                          fontWeight: 700,
                          lineHeight: 1.25,
                          maxWidth: "100%",
                        }}
                      >
                        <bdi dir="ltr">{`${clinicTime(r.scheduledAt)} – ${hhmm(s + SESSION)}`}</bdi>
                      </Typography>
                      <Typography
                        noWrap
                        sx={{
                          fontSize: "0.8rem",
                          fontWeight: 600,
                          lineHeight: 1.25,
                          maxWidth: "100%",
                        }}
                      >
                        {r.fullName}
                      </Typography>
                    </ButtonBase>
                  );
                })}
                {isToday && nowOpen && (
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
                      "&::before": {
                        content: '""',
                        position: "absolute",
                        insetInlineStart: -5,
                        top: -6,
                        width: 10,
                        height: 10,
                        borderRadius: "50%",
                        bgcolor: "warning.main",
                      },
                    }}
                  />
                )}
              </Box>
            );
          })}
        </Box>
      </Box>
    );

  const arrow = {
    width: 36,
    height: 36,
    bgcolor: "action.selected",
    color: "primary.dark",
    "&:hover": { bgcolor: "primary.main", color: "primary.contrastText" },
  };
  const heading =
    mode === "day"
      ? fmt(day, { day: "numeric", month: "long" })
      : `${fmt(first, { day: "numeric", month: "short" })} – ${fmt(last, { day: "numeric", month: "short" })}`;
  const over =
    mode === "day"
      ? day === today
        ? t("reservationsAdmin.calendar.today")
        : fmt(day, { weekday: "long" })
      : t("reservationsAdmin.calendar.weekOf", { name: person?.fullName ?? "" });

  return (
    <TrapFocus open={full && !paused} disableAutoFocus>
      <Box
        tabIndex={-1}
        role={full ? "dialog" : undefined}
        aria-modal={full || undefined}
        aria-label={full ? t("reservationsAdmin.calendar.calendar") : undefined}
        sx={{
          bgcolor: "background.paper",
          borderRadius: "20px",
          border: 1,
          borderColor: "divider",
          boxShadow: "0 24px 48px -32px rgba(60, 50, 20, 0.45)",
          overflow: "hidden",
          ...(full && {
            position: "fixed",
            inset: { xs: 0, md: 12 },
            zIndex: (th: Theme) => th.zIndex.modal - 1, // the manage dialog still opens on top
            borderRadius: { xs: 0, md: "20px" },
            boxShadow: "0 0 0 100vmax rgba(20, 24, 14, 0.45)",
          }),
        }}
      >
        {/* The day or week in large type, then Day/Week, back to today and the arrows. */}
        <Stack
          direction="row"
          sx={{
            alignItems: "center",
            flexWrap: "wrap",
            gap: 2,
            px: { xs: 2, md: 3 },
            py: 1.5,
            borderBottom: 1,
            borderColor: "divider",
          }}
        >
          <Box sx={{ flex: 1, minWidth: 200 }} aria-live="polite">
            <Typography
              sx={{ color: "warning.dark", fontWeight: 600, fontSize: "0.85rem", mb: 0.25 }}
            >
              {over}
            </Typography>
            <Typography
              component="h2"
              sx={{
                fontFamily: '"Redaction", "Amiri", serif',
                fontSize: { xs: "1.4rem", md: "1.6rem" },
                lineHeight: 1.1,
                color: "primary.dark",
              }}
            >
              {heading}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={mode}
              onChange={(_, v: "day" | "week" | null) => v && setMode(v)}
              aria-label={t("reservationsAdmin.calendar.range")}
            >
              <ToggleButton value="day" sx={{ px: 1.75 }}>
                {t("reservationsAdmin.calendar.day")}
              </ToggleButton>
              <ToggleButton value="week" sx={{ px: 1.75 }}>
                {t("reservationsAdmin.calendar.week")}
              </ToggleButton>
            </ToggleButtonGroup>
            {(mode === "day" ? day !== today : first !== weekStart(today)) && (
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
              aria-label={t(
                mode === "day"
                  ? "reservationsAdmin.calendar.prev"
                  : "reservationsAdmin.calendar.prevWeek",
              )}
              onClick={() => setDay((d) => shiftDay(d, mode === "day" ? -1 : -7))}
              sx={arrow}
            >
              <Back size={20} color="currentColor" />
            </IconButton>
            <IconButton
              aria-label={t(
                mode === "day"
                  ? "reservationsAdmin.calendar.next"
                  : "reservationsAdmin.calendar.nextWeek",
              )}
              onClick={() => setDay((d) => shiftDay(d, mode === "day" ? 1 : 7))}
              sx={arrow}
            >
              <Forward size={20} color="currentColor" />
            </IconButton>
            <IconButton
              aria-label={t(
                full ? "reservationsAdmin.calendar.shrink" : "reservationsAdmin.calendar.expand",
              )}
              onClick={() => setFull((f) => !f)}
              sx={{ ...arrow, bgcolor: "transparent", border: 1, borderColor: "divider" }}
            >
              {full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </IconButton>
          </Stack>
        </Stack>

        <Box sx={{ display: "flex", alignItems: "stretch" }}>
          {/* Week view: the staff list, like the front desk's, to pick whose week it is. */}
          {mode === "week" && (
            <Box
              component="nav"
              aria-label={t("reservationsAdmin.calendar.staff")}
              sx={{
                width: { xs: 76, md: 220 },
                flexShrink: 0,
                borderInlineEnd: 1,
                borderColor: "divider",
                py: 1,
              }}
            >
              {active.map((th) => {
                const chosen = th.id === person?.id;
                return (
                  <ButtonBase
                    key={th.id}
                    onClick={() => setPicked(th.id)}
                    aria-current={chosen ? "true" : undefined}
                    sx={{
                      display: "flex",
                      width: "100%",
                      justifyContent: "flex-start",
                      gap: 1.25,
                      px: 1.5,
                      py: 1,
                      textAlign: "start",
                      bgcolor: chosen ? "action.selected" : "transparent",
                      borderInlineStart: "3px solid",
                      borderColor: chosen ? "primary.main" : "transparent",
                      "&:hover": { bgcolor: chosen ? "action.selected" : "action.hover" },
                    }}
                  >
                    <TherapistAvatar therapist={th} size={34} />
                    <Box sx={{ minWidth: 0, display: { xs: "none", md: "block" } }}>
                      <Typography
                        noWrap
                        sx={{ fontWeight: chosen ? 700 : 500, fontSize: "0.92rem" }}
                      >
                        {th.fullName}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" component="p" noWrap>
                        {t("reservationsAdmin.calendar.weekCount", {
                          count: sessions.filter(
                            (r) => r.therapistId === th.id && r.status === "accepted",
                          ).length,
                        })}
                      </Typography>
                    </Box>
                  </ButtonBase>
                );
              })}
            </Box>
          )}
          <Box sx={{ flex: 1, minWidth: 0 }}>{grid}</Box>
        </Box>

        {/* The legend: what each colour means, with how many there are. */}
        <Stack
          direction="row"
          sx={{
            flexWrap: "wrap",
            columnGap: 3,
            rowGap: 1,
            px: { xs: 2, md: 3 },
            py: 1.5,
            borderTop: 1,
            borderColor: "divider",
          }}
        >
          {counts.map(({ kind, count }) => {
            const tone = toneOf(kind, theme);
            return (
              <Stack key={kind} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Box
                  sx={{
                    width: 14,
                    height: 14,
                    borderRadius: "4px",
                    // Dark mode: the bright tone itself, so the four kinds are easy to tell apart.
                    bgcolor: theme.palette.mode === "light" ? tone.bg : tone.ink,
                    border: kind === "waiting" ? "1.5px dashed" : "1px solid",
                    borderColor: tone.edge,
                  }}
                />
                <Typography variant="body2">
                  {t(`reservationsAdmin.calendar.kinds.${kind}`)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {count}
                </Typography>
              </Stack>
            );
          })}
        </Stack>
      </Box>
    </TrapFocus>
  );
};
