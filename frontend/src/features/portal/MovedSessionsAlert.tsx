import { Alert, AlertTitle, Box, Button, Link } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import { clinicTime } from "@/features/dashboard/format";
import { clinicDayLabel } from "./format";
import { useRecentMoves } from "./recentMoves";

// Tells the patient the clinic moved one of their upcoming sessions. Short on My
// profile, with a link; one line per moved session on My reservations.
export const MovedSessionsAlert = ({ compact = false }: { compact?: boolean }) => {
  const { t, i18n } = useTranslation();
  const { moves, dismiss } = useRecentMoves();

  // Nothing moved recently, or the patient already said "Got it".
  if (moves.length === 0) return null;

  // "Sun 6 Dec 2026, 10:00", the same as on the reservation card.
  const when = (iso: string) =>
    t("portal.reservations.dayAndTime", {
      day: clinicDayLabel(iso, i18n.language),
      time: clinicTime(iso),
    });

  return (
    <Alert
      severity="warning"
      sx={{ mb: 3 }}
      action={
        <Button color="inherit" size="small" onClick={dismiss}>
          {t("portal.movedAlert.gotIt")}
        </Button>
      }
    >
      <AlertTitle>{t("portal.movedAlert.title")}</AlertTitle>
      {compact ? (
        <>
          {t("portal.movedAlert.hint")}{" "}
          <Link
            component={RouterLink}
            to="/portal/reservations"
            color="inherit"
            sx={{ fontWeight: 600 }}
          >
            {t("portal.movedAlert.seeAll")}
          </Link>
        </>
      ) : (
        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
          {moves.map(
            (r) =>
              r.previousScheduledAt && (
                <li key={r.id}>
                  {t("portal.movedAlert.item", {
                    to: when(r.scheduledAt),
                    from: when(r.previousScheduledAt),
                  })}
                </li>
              ),
          )}
        </Box>
      )}
    </Alert>
  );
};
