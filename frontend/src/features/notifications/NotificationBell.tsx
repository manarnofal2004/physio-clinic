import { useEffect, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  ButtonBase,
  IconButton,
  Popover,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Bell, CalendarPlus, CalendarX, ClipboardList, UserPlus } from "lucide-react";
import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import type { AppNotification, NotificationType } from "@shared/api-types";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { clinicDayLabel, clinicTime, timeAgo } from "@/lib/dates";
import {
  NOTIFICATION_GROUPS,
  notificationPath,
  useNotificationMutations,
  useNotifications,
  useUnreadCount,
  type NotificationGroup,
} from "./api";

// Each kind has its own icon and colour, so the list can be read at a glance:
// new bookings olive, cancellations red, reports honey, patients the sidebar's stone.
const KINDS: Record<NotificationType, { icon: ReactNode; color: string }> = {
  reservation_new: { icon: <CalendarPlus size={18} />, color: "primary.main" },
  reservation_cancelled: { icon: <CalendarX size={18} />, color: "error.main" },
  report_new: { icon: <ClipboardList size={18} />, color: "accent.main" },
  patient_new: { icon: <UserPlus size={18} />, color: "text.secondary" },
};

const GROUPS: NotificationGroup[] = [
  "all",
  ...(Object.keys(NOTIFICATION_GROUPS) as NotificationGroup[]),
];

// One line in the list: the kind's icon, the sentence, and how long ago. Unread ones are
// bold with a dot. Clicking one marks it read and opens what it is about.
const Row = ({ n, onOpen }: { n: AppNotification; onOpen: (n: AppNotification) => void }) => {
  const { t, i18n } = useTranslation();
  const kind = KINDS[n.type];
  // The session's day and time, with an Arabic comma in Arabic.
  const comma = i18n.language === "ar" ? "،" : ",";
  const at = n.at ? `${clinicDayLabel(n.at, i18n.language)}${comma} ${clinicTime(n.at)}` : "";
  return (
    <ButtonBase
      component="li"
      onClick={() => onOpen(n)}
      sx={{
        display: "flex",
        alignItems: "flex-start",
        gap: 1.5,
        width: "100%",
        px: 2,
        py: 1.25,
        textAlign: "start",
        borderRadius: 2,
        "&:hover": { bgcolor: "action.hover" },
        "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main" },
      }}
    >
      <Box
        aria-hidden
        sx={{
          flexShrink: 0,
          display: "grid",
          placeItems: "center",
          width: 34,
          height: 34,
          borderRadius: "50%",
          color: kind.color,
          bgcolor: "action.hover",
        }}
      >
        {kind.icon}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: n.read ? 400 : 700 }}>
          {t(`notifications.types.${n.type}`, { name: n.name, at })}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {timeAgo(n.createdAt, i18n.language)}
        </Typography>
      </Box>
      {!n.read && (
        <Box
          role="img"
          aria-label={t("notifications.unread")}
          sx={{
            flexShrink: 0,
            mt: 1,
            width: 8,
            height: 8,
            borderRadius: "50%",
            bgcolor: "primary.main",
          }}
        />
      )}
    </ButtonBase>
  );
};

// The bell in the admin panel's top bar: the number of unread notifications, and a
// list that opens under it with a filter by kind and "Mark all as read".
export const NotificationBell = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const side = useTheme().direction === "rtl" ? "left" : "right";
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [group, setGroup] = useState<NotificationGroup>("all");
  const open = Boolean(anchor);

  const unread = useUnreadCount(true);
  const list = useNotifications(group, open);
  const { markRead, markAllRead } = useNotificationMutations();
  const items = list.data?.pages.flatMap((page) => page.data) ?? [];
  const count = unread.data ?? 0;

  // Switching between separate browser windows can leave both tabs visible.
  const { refetch: refreshUnread } = unread;
  useEffect(() => {
    const onFocus = () => void refreshUnread({ cancelRefetch: false });
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshUnread]);

  // When something new arrives, the pages it belongs to load again too, so a new booking
  // shows on the dashboard and in the reservations list without reloading the page.
  const queryClient = useQueryClient();
  const lastCount = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (unread.data === undefined) return;
    if (lastCount.current !== undefined && unread.data > lastCount.current) {
      for (const key of ["dashboard", "reservations", "patients", "reports", "notifications"]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    }
    lastCount.current = unread.data;
  }, [unread.data, queryClient]);

  const openOne = (n: AppNotification) => {
    if (!n.read) markRead.mutate(n.id);
    setAnchor(null);
    void navigate(notificationPath(n));
  };

  return (
    <>
      <Tooltip title={t("notifications.open")}>
        <IconButton
          onClick={(event) => setAnchor(event.currentTarget)}
          aria-label={count ? `${t("notifications.open")} (${count})` : t("notifications.open")}
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          <Badge badgeContent={count} color="error" max={99}>
            <Bell size={20} />
          </Badge>
        </IconButton>
      </Tooltip>

      <Popover
        open={open}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: side }}
        transformOrigin={{ vertical: "top", horizontal: side }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": t("notifications.title"),
            sx: { width: 380, maxWidth: "calc(100vw - 32px)", mt: 1, borderRadius: 3 },
          },
        }}
      >
        <Stack
          direction="row"
          sx={{ alignItems: "center", justifyContent: "space-between", px: 2, pt: 2, pb: 1 }}
        >
          <Typography variant="h6" component="h2">
            {t("notifications.title")}
          </Typography>
          <Button
            size="small"
            onClick={() => markAllRead.mutate()}
            disabled={count === 0}
            loading={markAllRead.isPending}
          >
            {t("notifications.markAll")}
          </Button>
        </Stack>

        <Box sx={{ px: 2, pb: 1, overflowX: "auto" }}>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={group}
            onChange={(_event, value: NotificationGroup | null) => value && setGroup(value)}
            aria-label={t("notifications.title")}
          >
            {GROUPS.map((g) => (
              <ToggleButton key={g} value={g} sx={{ px: 1.5, whiteSpace: "nowrap" }}>
                {t(`notifications.filters.${g}`)}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Box>

        <Box sx={{ maxHeight: 420, overflowY: "auto", px: 0.5, pb: 1 }}>
          {list.isPending ? (
            <LoadingState label={t("common.loading")} minHeight={120} />
          ) : list.isError ? (
            <ErrorState
              title={t("notifications.failed")}
              retryLabel={t("notifications.retry")}
              onRetry={() => void list.refetch()}
            />
          ) : items.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 3 }}>
              {group === "all" ? t("notifications.empty") : t("notifications.emptyFilter")}
            </Typography>
          ) : (
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
              {items.map((n) => (
                <Row key={n.id} n={n} onOpen={openOne} />
              ))}
            </Box>
          )}
          {list.hasNextPage && (
            <Button
              fullWidth
              size="small"
              onClick={() => void list.fetchNextPage()}
              loading={list.isFetchingNextPage}
            >
              {t("notifications.more")}
            </Button>
          )}
        </Box>
      </Popover>
    </>
  );
};
