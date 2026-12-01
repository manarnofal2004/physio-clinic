import { Box, ButtonBase, Typography, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { Slot, TodayOverview } from "@shared/api-types";
import { pickSlot } from "@/features/booking/pickSlot";
import { clinicMinutes, clinicTime } from "./clinicTime";

// Handwriting, as on the appointment card and the gallery captions.
const HAND = '"Caveat", "Aref Ruqaa", cursive';

const FIRST_HOUR = 8;
const LAST_HOUR = 18; // the last row; a session must start by 18:15 to end by 19:00
const LAST_START = 18 * 60 + 15;
const HOURS = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => FIRST_HOUR + i);
const QUARTERS = [0, 15, 30, 45];
const DAY_MINUTES = (LAST_HOUR + 1 - FIRST_HOUR) * 60;

// Hidden from the eye but read by screen readers (a plain Box's aria-label is not).
const srOnly = {
  position: "absolute",
  width: "1px",
  height: "1px",
  margin: "-1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

const hhmm = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

// A loose pen circle drawn around the nearest free time.
const PenCircle = () => (
  <Box
    component="svg"
    viewBox="0 0 100 50"
    preserveAspectRatio="none"
    aria-hidden
    sx={{
      position: "absolute",
      inset: "-6px -10px",
      width: "calc(100% + 20px)",
      height: "calc(100% + 12px)",
      color: "warning.main",
      pointerEvents: "none",
      overflow: "visible",
    }}
  >
    <path
      d="M54 4 C 82 3, 98 14, 96 27 C 94 42, 66 48, 44 46 C 18 44, 2 36, 4 23 C 6 10, 28 3, 58 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
    />
  </Box>
);

// Today as a page of the clinic's appointment book: a row for each hour with its
// quarter hours written in by hand. Times inside a session are struck through, other
// times that can't be booked and times that have passed are faded, and free ones can be tapped: that fills in the booking form below
// with today and that time. The nearest free time is circled, and a dashed line marks now.
export const DayPage = ({
  overview,
  slots,
  title,
  note,
}: {
  overview: TodayOverview;
  slots: Slot[];
  title: string; // "Today, Sunday 29 November"
  note: string; // "7 free times left today"
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const light = theme.palette.mode === "light";
  // Pencil lines on the paper, and the honey margin line. The colour goes inside each
  // border, so the responsive borders below keep it.
  const rule = `1px solid ${light ? "rgba(60, 50, 20, 0.16)" : "rgba(231, 236, 223, 0.14)"}`;
  const margin = `2px solid ${light ? "rgba(154, 107, 31, 0.45)" : "rgba(224, 180, 95, 0.4)"}`;
  const now = clinicMinutes(overview.now);
  const free = new Map(
    slots.filter((s) => s.scheduledAt > overview.now).map((s) => [s.time, s] as const),
  );
  const nearest = [...free.keys()].sort()[0];
  // Times inside a real session. A time can also be unavailable for other reasons
  // (too close to a session, or no physiotherapist working then): those are only faded,
  // so the day does not look fuller than it is.
  const sessions = overview.sessions.map((x) => ({
    start: clinicMinutes(x.startsAt),
    end: clinicMinutes(x.endsAt),
  }));
  const inSession = (minutes: number) =>
    sessions.some((x) => x.start <= minutes && minutes < x.end);
  const nowTop = ((now - FIRST_HOUR * 60) / DAY_MINUTES) * 100;
  const showNow = nowTop > 0 && nowTop < 100;
  const running =
    overview.runningNow > 0
      ? t("availability.running", { count: overview.runningNow })
      : t("availability.runningNone");

  const book = (slot: Slot) => {
    pickSlot({ date: overview.date, scheduledAt: slot.scheduledAt });
    document.getElementById("booking")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <Box
      sx={{
        position: "relative",
        transform: "rotate(-0.6deg)",
        maxWidth: 1060,
        mx: "auto",
      }}
    >
      {/* The paper and its shadow on their own layer under the writing: a drop-shadow
          filter on the writing itself made Chrome drop parts of the Arabic text. */}
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          inset: 0,
          filter: "drop-shadow(0 12px 22px rgba(60, 50, 20, 0.18))",
          // The same torn paper as the gallery sheet and the appointment card.
          backgroundImage: `url(/images/${light ? "paper" : "paper-dark"}.webp)`,
          backgroundSize: "100% 100%",
          backgroundRepeat: "no-repeat",
        }}
      />
      <Box
        sx={{
          position: "relative",
          px: { xs: 2.5, md: 5 },
          pt: { xs: 3.5, md: 3.5 },
          pb: { xs: 4, md: 3.5 },
        }}
      >
        {/* The page's heading in pen, and a note in the corner. */}
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "baseline",
            justifyContent: "space-between",
            columnGap: 3,
            rowGap: 0.5,
            mb: { xs: 2, md: 4 },
          }}
        >
          <Typography
            component="p"
            sx={{
              fontFamily: HAND,
              fontSize: { xs: "2rem", md: "2.3rem" },
              lineHeight: 1.1,
              color: "primary.dark",
            }}
          >
            {title}
          </Typography>
          <Box sx={{ textAlign: "end" }}>
            <Typography
              sx={{ fontFamily: HAND, fontSize: "1.6rem", lineHeight: 1.1, color: "warning.dark" }}
            >
              {note}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {running}
            </Typography>
          </Box>
        </Box>

        {/* Phones: a ruled line per hour, the hour in the margin. Wider screens: the page
            turned into a planner, a column per hour with its quarters under it, so the
            whole day fits on one screen. */}
        <Box
          role="list"
          aria-label={t("availability.pageLabel")}
          sx={{
            position: "relative",
            display: { md: "grid" },
            gridTemplateColumns: { md: `repeat(${HOURS.length}, minmax(0, 1fr))` },
          }}
        >
          {HOURS.map((hour) => (
            <Box
              key={hour}
              role="listitem"
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "34px repeat(4, 1fr)", md: "1fr" },
                gridTemplateRows: { md: "auto repeat(4, 38px)" },
                alignItems: "center",
                minHeight: { xs: 42 },
                // Ruled lines: under each row on phones, between the columns on wider screens.
                borderBottom: { xs: rule, md: 0 },
                borderInlineEnd: { md: hour === LAST_HOUR ? 0 : rule },
              }}
            >
              {/* The hour, written in the margin, with the margin line after it. */}
              <Typography
                sx={{
                  fontFamily: HAND,
                  fontSize: { xs: "1.35rem", md: "1.6rem" },
                  color: "text.secondary",
                  alignSelf: "stretch",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: { md: "center" },
                  // The margin line: beside the hour on phones, under it on wider screens.
                  borderInlineEnd: { xs: margin, md: 0 },
                  borderBottom: { md: margin },
                  marginInlineEnd: { xs: "8px", md: 0 },
                  mb: { md: 0.5 },
                }}
              >
                <bdi dir="ltr">{hour}</bdi>
              </Typography>

              {QUARTERS.map((q) => {
                const minutes = hour * 60 + q;
                const time = hhmm(minutes);
                if (minutes > LAST_START) return <Box key={q} />;
                const slot = free.get(time);
                const past = minutes <= now;
                const text = (
                  <Typography
                    component="span"
                    sx={{
                      fontFamily: '"Caveat", cursive',
                      fontSize: { xs: "1.3rem", md: "1.4rem" },
                      lineHeight: 1,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    <bdi dir="ltr">{time}</bdi>
                  </Typography>
                );

                if (slot) {
                  return (
                    <Box key={q} sx={{ display: "flex", justifyContent: "center" }}>
                      <ButtonBase
                        onClick={() => book(slot)}
                        aria-label={t("availability.bookAt", { time })}
                        sx={{
                          position: "relative",
                          px: 1,
                          py: 0.25,
                          borderRadius: 2,
                          color: "primary.dark",
                          transition: "background-color 150ms",
                          "&:hover": { bgcolor: "action.selected" },
                          "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main" },
                        }}
                      >
                        {text}
                        {time === nearest && <PenCircle />}
                      </ButtonBase>
                    </Box>
                  );
                }
                const booked = !past && inSession(minutes);
                return (
                  <Box
                    key={q}
                    sx={{
                      display: "flex",
                      justifyContent: "center",
                      color: "text.secondary",
                      opacity: past ? 0.35 : booked ? 0.7 : 0.45,
                      // In a session: struck through in pen.
                      ...(booked && {
                        "& span": {
                          textDecoration: "line-through",
                          textDecorationThickness: "2px",
                          textDecorationColor: theme.palette.text.secondary,
                        },
                      }),
                    }}
                  >
                    {text}
                    {!past && (
                      <Box component="span" sx={srOnly}>
                        {", "}
                        {t(booked ? "availability.taken" : "availability.unavailable")}
                      </Box>
                    )}
                  </Box>
                );
              })}
            </Box>
          ))}

          {/* Now: a dashed honey line, across the rows on phones and down through the
              hour columns on wider screens, at the point the clock has reached. */}
          {showNow && (
            <Box
              aria-hidden
              sx={{
                position: "absolute",
                pointerEvents: "none",
                borderColor: "warning.main",
                // Phones: across the page, after the margin.
                insetInlineStart: { xs: 34, md: `${nowTop}%` },
                insetInlineEnd: { xs: 0, md: "auto" },
                top: { xs: `${nowTop}%`, md: 0 },
                bottom: { md: 0 },
                borderTop: { xs: "2px dashed", md: 0 },
                borderInlineStart: { md: "2px dashed" },
              }}
            >
              <Typography
                component="span"
                sx={{
                  position: "absolute",
                  insetInlineEnd: { xs: 0, md: "auto" },
                  insetInlineStart: { md: 6 },
                  top: { xs: -26, md: -30 },
                  whiteSpace: "nowrap",
                  fontFamily: HAND,
                  fontSize: "1.2rem",
                  color: "warning.dark",
                }}
              >
                {t("availability.now", { time: clinicTime(overview.now) })}
              </Typography>
            </Box>
          )}
        </Box>

        <Typography sx={{ mt: 2, fontFamily: HAND, fontSize: "1.35rem", color: "text.secondary" }}>
          {t("availability.tapHint")}
        </Typography>
      </Box>
    </Box>
  );
};
