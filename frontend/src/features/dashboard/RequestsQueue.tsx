import { useState } from "react";
import { Avatar, Box, ButtonBase, Paper, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import type { Reservation } from "@shared/api-types";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { useNotify } from "@/components/notifications/useNotify";
import { ManageReservationDialog } from "@/features/reservations/ManageReservationDialog";
import { clinicDay, clinicDayLabel, clinicTime, dateLocale } from "@/lib/dates";
import { useNewRequests } from "./api";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

// "8 minutes ago", "3 hours ago", "yesterday", in the page language.
const ago = (iso: string, language: string) => {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  const rtf = new Intl.RelativeTimeFormat(dateLocale(language), { numeric: "auto" });
  if (minutes < 60) return rtf.format(-Math.max(minutes, 0), "minute");
  if (minutes < 60 * 24) return rtf.format(-Math.round(minutes / 60), "hour");
  return rtf.format(-Math.round(minutes / (60 * 24)), "day");
};

// "New requests", in the same style as "Physiotherapists today" beside it: the newest
// booking requests from the website, who asked, for when and how long ago. Staff who
// may manage reservations accept one right here; the panel hides when none wait.
export const RequestsQueue = ({
  canManage,
  reservationsPath,
}: {
  canManage: boolean;
  reservationsPath: string;
}) => {
  const { t, i18n } = useTranslation();
  const notify = useNotify();
  const queue = useNewRequests(clinicDay(new Date()), true);
  const [managing, setManaging] = useState<Reservation | null>(null);
  const total = queue.data?.meta.total ?? 0;
  // With nothing waiting the panel hides, but a request someone has open stays open
  // until they close it, even if another staff member handled it meanwhile.
  const dialog = managing && (
    <ManageReservationDialog
      reservation={managing}
      onClose={() => setManaging(null)}
      onSaved={() => {
        setManaging(null);
        notify.success(t("reservationsAdmin.saved"));
      }}
    />
  );
  const hidden = Boolean(queue.data) && total === 0;

  const rowSx = {
    display: "flex",
    width: "100%",
    justifyContent: "flex-start",
    alignItems: "center",
    gap: 1.5,
    py: 1.25,
    textAlign: "start",
    borderRadius: 2,
    "&:hover": { bgcolor: "action.hover" },
    "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main" },
  } as const;

  // The dialog keeps its place in the tree, so hiding the panel never resets it.
  return (
    <>
      {!hidden && (
        <Paper variant="outlined" component="section" aria-labelledby="dash-queue" sx={{ p: 2.25 }}>
          <Stack
            direction="row"
            sx={{ alignItems: "baseline", justifyContent: "space-between", mb: 1 }}
          >
            <Typography
              id="dash-queue"
              component="h2"
              sx={{ fontSize: "1.05rem", fontWeight: 600, color: "primary.dark" }}
            >
              {t("dashboard.queue.title", { count: total })}
            </Typography>
            <ButtonBase
              component={RouterLink}
              to={reservationsPath}
              sx={{ fontSize: "0.88rem", color: "primary.dark", borderRadius: 1, px: 0.5 }}
            >
              {t("dashboard.queue.viewAll")}
            </ButtonBase>
          </Stack>
          {queue.isPending ? (
            <LoadingState label={t("common.loading")} minHeight={100} />
          ) : queue.isError && !queue.data ? (
            <ErrorState
              title={t("dashboard.queue.error")}
              retryLabel={t("dashboard.retry")}
              onRetry={() => void queue.refetch()}
            />
          ) : (
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
              {queue.data.data.map((r) => {
                const row = (
                  <>
                    <Avatar
                      sx={{
                        width: 44,
                        height: 44,
                        fontSize: "0.9rem",
                        fontWeight: 600,
                        bgcolor: "action.selected",
                        color: "primary.dark",
                      }}
                    >
                      {initials(r.fullName)}
                    </Avatar>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography noWrap sx={{ fontWeight: 600, lineHeight: 1.3 }}>
                        {r.fullName}
                      </Typography>
                      <Typography noWrap variant="caption" color="text.secondary" component="p">
                        {clinicDayLabel(r.scheduledAt, i18n.language)},{" "}
                        <bdi dir="ltr">{clinicTime(r.scheduledAt)}</bdi>
                      </Typography>
                      <Typography variant="caption" sx={{ color: "warning.dark" }}>
                        {ago(r.createdAt, i18n.language)}
                      </Typography>
                    </Box>
                  </>
                );
                return (
                  <Box
                    component="li"
                    key={r.id}
                    sx={{ "& + &": { borderTop: 1, borderColor: "divider" } }}
                  >
                    {canManage ? (
                      <ButtonBase onClick={() => setManaging(r)} sx={rowSx}>
                        {row}
                      </ButtonBase>
                    ) : (
                      <ButtonBase component={RouterLink} to={reservationsPath} sx={rowSx}>
                        {row}
                      </ButtonBase>
                    )}
                  </Box>
                );
              })}
            </Box>
          )}
        </Paper>
      )}
      {dialog}
    </>
  );
};
