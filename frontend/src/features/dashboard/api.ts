import { useQuery } from "@tanstack/react-query";
import type { ApiPaginated, ApiSuccess, DashboardStats, Reservation } from "@shared/api-types";
import { apiClient } from "@/lib/api/client";

export type { DashboardStats } from "@shared/api-types";

export const DASHBOARD_KEY = ["dashboard"];

// The numbers change while the page stays open (a new booking, a session that
// starts), so the dashboard asks again every minute.
const REFRESH_MS = 60_000;

// Every number and chart on the dashboard in one call (GET /api/dashboard/stats).
// The server counts only the patients the user may see.
export const useDashboardStats = () =>
  useQuery({
    queryKey: [...DASHBOARD_KEY, "stats"],
    queryFn: async () => {
      const { data } = await apiClient.get<ApiSuccess<DashboardStats>>("/dashboard/stats");
      return data.data;
    },
    refetchInterval: REFRESH_MS,
  });

// Every page of one kind of reservation in the month. The server sends at most 100
// at a time, so a busy month takes more than one request.
export const allPages = async (params: Record<string, string | number>) => {
  const fetchPage = async (page: number) =>
    (
      await apiClient.get<ApiPaginated<Reservation>>("/reservations", {
        params: { ...params, page, limit: 100, sort: "scheduledAt" },
      })
    ).data;
  // The first page says how many pages there are; the rest are asked for together.
  const first = await fetchPage(1);
  const rest = await Promise.all(
    Array.from({ length: first.meta.totalPages - 1 }, (_, i) => fetchPage(i + 2)),
  );
  return [first, ...rest].flatMap((p) => p.data);
};

// The month's sessions for the calendar ("2026-11"): waiting and confirmed ones,
// by time. Rejected and cancelled ones are never asked for, so they can't push
// real sessions out of the list.
export const useMonthSessions = (month: string, enabled: boolean) =>
  useQuery({
    queryKey: ["reservations", "month", month],
    queryFn: async () => {
      const [y = 0, m = 1] = month.split("-").map(Number);
      const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const range = { from: `${month}-01`, to: `${month}-${last}` };
      const [waiting, confirmed] = await Promise.all([
        allPages({ ...range, status: "pending" }),
        allPages({ ...range, status: "accepted" }),
      ]);
      return [...waiting, ...confirmed].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
    },
    enabled,
    refetchInterval: REFRESH_MS,
  });

// The newest booking requests still waiting for the clinic, newest first, from today
// on, for the queue beside the calendar. Asks again every minute like the rest.
export const useNewRequests = (from: string, enabled: boolean) =>
  useQuery({
    queryKey: ["reservations", "queue", from],
    queryFn: async () =>
      (
        await apiClient.get<ApiPaginated<Reservation>>("/reservations", {
          params: { status: "pending", from, sort: "-createdAt", limit: 5, page: 1 },
        })
      ).data,
    enabled,
    refetchInterval: REFRESH_MS,
  });
