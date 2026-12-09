import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ApiPaginated,
  ApiSuccess,
  AppNotification,
  NotificationType,
} from "@shared/api-types";
import { apiClient } from "@/lib/api/client";

const NOTIFICATIONS_KEY = ["notifications"];
const PAGE_SIZE = 10;

// The filter groups in the bell, and the types in each.
export const NOTIFICATION_GROUPS = {
  reservations: ["reservation_new", "reservation_cancelled"],
  reports: ["report_new"],
  patients: ["patient_new"],
} as const satisfies Record<string, readonly NotificationType[]>;

export type NotificationGroup = keyof typeof NOTIFICATION_GROUPS | "all";

// The number on the bell, asked every 5 seconds while the page is in view (one small
// count), and at once when the admin comes back to the tab. A hidden tab doesn't ask.
export const useUnreadCount = (enabled: boolean) =>
  useQuery({
    queryKey: [...NOTIFICATIONS_KEY, "unread-count"],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiSuccess<{ count: number }>>(
        "/notifications/unread-count",
      );
      return data.data.count;
    },
    enabled,
    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

// The list in the open bell, newest first, ten at a time ("Show more" loads the next ten).
// Only asked for while the bell is open.
export const useNotifications = (group: NotificationGroup, enabled: boolean) =>
  useInfiniteQuery({
    queryKey: [...NOTIFICATIONS_KEY, "list", group],
    queryFn: async ({ pageParam }) => {
      const { data } = await apiClient.get<ApiPaginated<AppNotification>>("/notifications", {
        params: {
          page: pageParam,
          limit: PAGE_SIZE,
          ...(group !== "all" && { types: NOTIFICATION_GROUPS[group].join(",") }),
        },
      });
      return data;
    },
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    enabled,
  });

// Mark one or all as read; afterwards the number and the list load again.
export const useNotificationMutations = () => {
  const queryClient = useQueryClient();
  const onSettled = () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
  return {
    markRead: useMutation({
      mutationFn: (id: string) => apiClient.post(`/notifications/${id}/read`),
      onSettled,
    }),
    markAllRead: useMutation({
      mutationFn: () => apiClient.post("/notifications/read-all"),
      onSettled,
    }),
  };
};

// Where a notification leads in the admin panel.
export const notificationPath = (n: AppNotification) => {
  switch (n.type) {
    case "report_new":
      return `/admin/reports/${n.targetId}`;
    case "patient_new":
      return `/admin/patients/${n.targetId}`;
    default:
      // The reservations page opens this one in its manage dialog.
      return `/admin/reservations?open=${n.targetId}`;
  }
};
