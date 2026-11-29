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
// quarter hours written in by hand. Booked times are struck through, times that have
// passed are faded, and free ones can be tapped: that fills in the booking form below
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
  const now = clinicMinutes(overview.now);
  const free = new Map(
    slots.filter((s) => s.scheduledAt > overview.now).map((s) => [s.time, s] as const),
  );
  const nearest = [...free.keys()].sort()[0];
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
        filter: "drop-shadow(0 12px 22px rgba(60, 50, 20, 0.18))",
        transform: "rotate(-0.6deg)",
        maxWidth: 980,
        mx: "auto",
      }}
    >
      <Box
        sx={{
          // The same torn paper as the gallery sheet and the appointment card.
          backgroundImage: `url(/images/${light ? "paper" : "paper-dark"}.webp)`,
          backgroundSize: "100% 100%",
          backgroundRepeat: "no-repeat",
          px: { xs: 2.5, md: 6 },
          pt: { xs: 3.5, md: 4.5 },
          pb: { xs: 4, md: 5 },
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
            mb: 2,
          }}
        >
          <Typography
            component="p"
            sx={{
              fontFamily: HAND,
              fontSize: { xs: "2rem", md: "2.6rem" },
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

        {/* The ruled lines: one row per hour, the hour in the margin. */}
        <Box role="list" aria-label={t("availability.pageLabel")} sx={{ position: "relative" }}>
          {HOURS.map((hour) => (
            <Box
              key={hour}
              role="listitem"
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "34px repeat(4, 1fr)", md: "56px repeat(4, 1fr)" },
                alignItems: "center",
                minHeight: { xs: 42, md: 46 },
                borderBottom: "1px solid",
                borderColor: light ? "rgba(60, 50, 20, 0.16)" : "rgba(231, 236, 223, 0.14)",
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
                  borderInlineEnd: "2px solid",
                  borderColor: light ? "rgba(154, 107, 31, 0.45)" : "rgba(224, 180, 95, 0.4)",
                  marginInlineEnd: { xs: "8px", md: "16px" },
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
                      fontSize: { xs: "1.3rem", md: "1.55rem" },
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
                return (
                  <Box
                    key={q}
                    aria-label={past ? undefined : t("availability.taken", { time })}
                    sx={{
                      display: "flex",
                      justifyContent: "center",
                      color: "text.secondary",
                      opacity: past ? 0.35 : 0.7,
                      // Booked: struck through in pen.
                      ...(!past && {
                        "& span": {
                          textDecoration: "line-through",
                          textDecorationThickness: "2px",
                          textDecorationColor: theme.palette.text.secondary,
                        },
                      }),
                    }}
                  >
                    {text}
                  </Box>
                );
              })}
            </Box>
          ))}

          {/* Now: a dashed honey line across the page. */}
          {showNow && (
            <Box
              aria-hidden
              sx={{
                position: "absolute",
                insetInlineStart: { xs: 34, md: 56 },
                insetInlineEnd: 0,
                top: `${nowTop}%`,
                borderTop: "2px dashed",
                borderColor: "warning.main",
                pointerEvents: "none",
              }}
            >
              <Typography
                component="span"
                sx={{
                  position: "absolute",
                  insetInlineEnd: 0,
                  top: -26,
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
