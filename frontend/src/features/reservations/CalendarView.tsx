import { useState } from "react";
import { Box, ButtonBase, IconButton, Stack, Typography, useTheme } from "@mui/material";
import { alpha } from "@mui/material/styles";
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
const ROW = 18; // pixels for a quarter of an hour
const px = (minutes: number) => ((minutes - OPEN) / 15) * ROW;
const HOURS = Array.from({ length: (CLOSE - OPEN) / 60 }, (_, i) => OPEN / 60 + i);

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

// One clinic day as a calendar: the hours down the side, a column for each active
// physiotherapist and one for requests nobody has taken yet. Accepted sessions are
// olive blocks, pending requests honey ones; declined and cancelled ones are left out.
// Hours a physiotherapist doesn't work are hatched.
export const CalendarView = ({ therapists, onOpen }: CalendarViewProps) => {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const isRtl = theme.direction === "rtl";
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
  const columns: { id: string; therapist?: Therapist; items: Reservation[] }[] = [
    {
      id: "none",
      items: sessions.filter((r) => !r.therapistId || r.status === "pending"),
    },
    ...active.map((th) => ({
      id: th.id,
      therapist: th,
      items: sessions.filter((r) => r.therapistId === th.id && r.status === "accepted"),
    })),
  ];

  const title = new Intl.DateTimeFormat(i18n.language === "ar" ? "ar-u-nu-latn" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
  const Back = isRtl ? ChevronRight : ChevronLeft;
  const Forward = isRtl ? ChevronLeft : ChevronRight;

  // Now, as a line across the columns, when the day shown is today and the clinic is open.
  const nowMinutes = clinicMinutes(new Date().toISOString());
  const showNow = day === today && nowMinutes > OPEN && nowMinutes < CLOSE;
  const height = px(CLOSE);
  const hatch = `repeating-linear-gradient(135deg, ${alpha(theme.palette.text.primary, 0.05)} 0 6px, transparent 6px 12px)`;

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
      // inside its own box.
      <Box sx={{ overflowX: "auto" }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: `52px repeat(${columns.length}, minmax(150px, 1fr))`,
            minWidth: 52 + columns.length * 150,
          }}
        >
          {/* Column heads: the physiotherapist with their photo, or "Not assigned". */}
          <Box sx={{ borderBottom: 1, borderColor: "divider" }} />
          {columns.map((col) => (
            <Stack
              key={col.id}
              direction="row"
              spacing={1}
              sx={{
                alignItems: "center",
                px: 1.25,
                py: 1.25,
                borderBottom: 1,
                borderInlineStart: 1,
                borderColor: "divider",
                minWidth: 0,
              }}
            >
              {col.therapist ? (
                <TherapistAvatar therapist={col.therapist} size={30} />
              ) : (
                <Box
                  sx={{
                    width: 30,
                    height: 30,
                    borderRadius: "50%",
                    border: "2px dashed",
                    borderColor: "warning.main",
                    flexShrink: 0,
                  }}
                />
              )}
              <Typography noWrap sx={{ fontWeight: 600, fontSize: "0.95rem" }}>
                {col.therapist ? col.therapist.fullName : t("reservationsAdmin.calendar.waiting")}
              </Typography>
            </Stack>
          ))}

          {/* The hours down the side. */}
          <Box sx={{ position: "relative", height }}>
            {HOURS.map((h) => (
              <Typography
                key={h}
                variant="caption"
                color="text.secondary"
                sx={{
                  position: "absolute",
                  top: px(h * 60) + 2,
                  insetInlineEnd: 8,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {`${String(h).padStart(2, "0")}:00`}
              </Typography>
            ))}
          </Box>

          {columns.map((col) => {
            const { placed, lanes } = withLanes(col.items);
            const hours = col.therapist?.schedule.find((s) => s.day === weekday(day));
            const start = hours ? toMinutes(hours.start) : CLOSE;
            const end = hours ? toMinutes(hours.end) : CLOSE;
            return (
              <Box
                key={col.id}
                sx={{
                  position: "relative",
                  height,
                  borderInlineStart: 1,
                  borderColor: "divider",
                  // A line every hour and a fainter one every half hour.
                  backgroundImage: `repeating-linear-gradient(to bottom, ${theme.palette.divider} 0 1px, transparent 1px ${ROW * 2}px)`,
                  backgroundSize: `100% ${ROW * 2}px`,
                }}
              >
                {/* Hours this physiotherapist doesn't work: hatched. */}
                {col.therapist && (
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
                  const pending = r.status === "pending";
                  const width = 100 / lanes;
                  return (
                    <ButtonBase
                      key={r.id}
                      onClick={onOpen ? () => onOpen(r) : undefined}
                      disabled={!onOpen}
                      aria-label={`${clinicTime(r.scheduledAt)} ${r.fullName}, ${t(`reservationsAdmin.statuses.${r.status}`)}`}
                      sx={{
                        position: "absolute",
                        top: px(s) + 1,
                        height: (SESSION / 15) * ROW - 2,
                        insetInlineStart: `calc(${lane * width}% + 3px)`,
                        width: `calc(${width}% - 6px)`,
                        display: "block",
                        textAlign: "start",
                        overflow: "hidden",
                        borderRadius: 1.5,
                        px: 1,
                        py: 0.5,
                        // A tint laid over the card colour, so the grid lines don't show through.
                        backgroundColor: "background.paper",
                        backgroundImage: `linear-gradient(${alpha(
                          pending ? theme.palette.warning.main : theme.palette.primary.main,
                          pending ? 0.2 : 0.16,
                        )}, ${alpha(pending ? theme.palette.warning.main : theme.palette.primary.main, pending ? 0.2 : 0.16)})`,
                        borderInlineStart: "4px solid",
                        borderColor: pending ? "warning.main" : "primary.main",
                        color: "text.primary",
                        transition: "transform 120ms, box-shadow 120ms",
                        "&:hover": { transform: "translateY(-1px)", boxShadow: 2 },
                        "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main" },
                        "&.Mui-disabled": { color: "text.primary" },
                      }}
                    >
                      <Typography
                        sx={{
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          lineHeight: 1.2,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        <bdi dir="ltr">{clinicTime(r.scheduledAt)}</bdi>
                      </Typography>
                      <Typography noWrap sx={{ fontSize: "0.85rem", lineHeight: 1.25 }}>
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
                      borderColor: "error.main",
                      pointerEvents: "none",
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
        border: 1,
        borderColor: "divider",
        borderRadius: 4,
        overflow: "hidden",
      }}
    >
      {/* The day, with arrows to the day before and after, and back to today. */}
      <Stack
        direction="row"
        sx={{
          alignItems: "center",
          gap: 1,
          px: 2,
          py: 1.5,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <IconButton
          size="small"
          aria-label={t("reservationsAdmin.calendar.prev")}
          onClick={() => setDay((d) => shiftDay(d, -1))}
        >
          <Back size={20} />
        </IconButton>
        <IconButton
          size="small"
          aria-label={t("reservationsAdmin.calendar.next")}
          onClick={() => setDay((d) => shiftDay(d, 1))}
        >
          <Forward size={20} />
        </IconButton>
        <Typography
          component="h2"
          sx={{ fontSize: "1.15rem", fontWeight: 600, flex: 1 }}
          aria-live="polite"
        >
          {title}
        </Typography>
        {day !== today && (
          <ButtonBase
            onClick={() => setDay(today)}
            sx={{
              px: 1.5,
              py: 0.5,
              borderRadius: 999,
              bgcolor: "action.selected",
              fontWeight: 600,
            }}
          >
            {t("reservationsAdmin.calendar.today")}
          </ButtonBase>
        )}
        <Stack direction="row" spacing={2} sx={{ display: { xs: "none", md: "flex" } }}>
          <Legend
            color={theme.palette.primary.main}
            label={t("reservationsAdmin.statuses.accepted")}
          />
          <Legend
            color={theme.palette.warning.main}
            label={t("reservationsAdmin.statuses.pending")}
          />
        </Stack>
      </Stack>
      {body}
    </Box>
  );
};

const Legend = ({ color, label }: { color: string; label: string }) => (
  <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
    <Box
      sx={{
        width: 12,
        height: 12,
        borderRadius: 0.5,
        bgcolor: alpha(color, 0.25),
        borderInlineStart: `3px solid ${color}`,
      }}
    />
    <Typography variant="body2" color="text.secondary">
      {label}
    </Typography>
  </Stack>
);
