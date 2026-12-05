import { useState } from "react";
import { Avatar, Box, ButtonBase, Stack, Typography } from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import type { Reservation } from "@shared/api-types";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { useNotify } from "@/components/notifications/useNotify";
import { ManageReservationDialog } from "@/features/reservations/ManageReservationDialog";
import { clinicDay, clinicDayLabel, clinicTime, dateLocale } from "@/lib/dates";
import { useNewRequests } from "./api";
import { Panel } from "./Panel";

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

// The newest booking requests from the website, like an inbox: who asked, for when,
// and how long ago. Staff who may manage reservations accept one right here.
export const RequestsQueue = ({
  canManage,
  reservationsPath,
}: {
  canManage: boolean;
  reservationsPath: string;
}) => {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const notify = useNotify();
  const queue = useNewRequests(clinicDay(new Date()), true);
  const [managing, setManaging] = useState<Reservation | null>(null);
  const total = queue.data?.meta.total ?? 0;

  let body;
  if (queue.isPending) body = <LoadingState label={t("common.loading")} minHeight={120} />;
  else if (queue.isError && !queue.data)
    body = (
      <ErrorState
        title={t("dashboard.queue.error")}
        retryLabel={t("dashboard.retry")}
        onRetry={() => void queue.refetch()}
      />
    );
  else if (queue.data.data.length === 0) body = <EmptyState title={t("dashboard.queue.empty")} />;
  else
    body = (
      <Stack component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {queue.data.data.map((r) => {
          const row = (
            <>
              <Avatar
                sx={{
                  width: 36,
                  height: 36,
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  bgcolor: alpha(theme.palette.warning.main, 0.18),
                  color: "text.primary",
                }}
              >
                {initials(r.fullName)}
              </Avatar>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography noWrap sx={{ fontWeight: 600, fontSize: "0.92rem" }}>
                  {r.fullName}
                </Typography>
                <Typography noWrap variant="caption" color="text.secondary" component="p">
                  {clinicDayLabel(r.scheduledAt, i18n.language)},{" "}
                  <bdi dir="ltr">{clinicTime(r.scheduledAt)}</bdi>
                </Typography>
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                {ago(r.createdAt, i18n.language)}
              </Typography>
            </>
          );
          const sx = {
            display: "flex",
            width: "100%",
            justifyContent: "flex-start",
            alignItems: "center",
            gap: 1.25,
            px: 1,
            py: 1,
            borderRadius: "10px",
            textAlign: "start",
            "&:hover": { bgcolor: "action.hover" },
            "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main" },
          } as const;
          return (
            <Box
              component="li"
              key={r.id}
              sx={{ "& + &": { borderTop: 1, borderColor: "divider" } }}
            >
              {canManage ? (
                <ButtonBase onClick={() => setManaging(r)} sx={sx}>
                  {row}
                </ButtonBase>
              ) : (
                <ButtonBase component={RouterLink} to={reservationsPath} sx={sx}>
                  {row}
                </ButtonBase>
              )}
            </Box>
          );
        })}
      </Stack>
    );

  return (
    <>
      <Panel
        id="dash-queue"
        title={t("dashboard.queue.title", { count: total })}
        subtitle={t("dashboard.queue.subtitle")}
        action={
          <ButtonBase
            component={RouterLink}
            to={reservationsPath}
            sx={{ fontSize: "0.88rem", color: "primary.dark", borderRadius: 2, px: 0.5 }}
          >
            {t("dashboard.queue.viewAll")}
          </ButtonBase>
        }
      >
        {body}
      </Panel>
      {managing && (
        <ManageReservationDialog
          reservation={managing}
          onClose={() => setManaging(null)}
          onSaved={() => {
            setManaging(null);
            notify.success(t("reservationsAdmin.saved"));
          }}
        />
      )}
    </>
  );
};
