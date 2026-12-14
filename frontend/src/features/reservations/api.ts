import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ApiPaginated,
  ApiSuccess,
  RescheduleNews,
  Reservation,
  ReservationStatus,
  ReservationUpdate,
  StaffReservationInput,
  Therapist,
} from "@shared/api-types";
import { allPages } from "@/features/dashboard/api";
import { apiClient } from "@/lib/api/client";

// The dashboard's month calendar uses ["reservations", "month", ...], so refreshing
// this key after a change also refreshes the calendar.
const RESERVATIONS_KEY = ["reservations"];

export interface ReservationsFilter {
  page: number; // one-based
  limit: number;
  status: ReservationStatus | "";
  therapistId: string; // "" for every physiotherapist
  from: string; // clinic day "YYYY-MM-DD", or ""
  to: string;
}

// Only the filters that are set, as the API's query params.
const params = (f: ReservationsFilter) => ({
  page: f.page,
  limit: f.limit,
  sort: "scheduledAt",
  ...(f.status && { status: f.status }),
  ...(f.therapistId && { therapistId: f.therapistId }),
  ...(f.from && { from: f.from }),
  ...(f.to && { to: f.to }),
});

// One page of reservations, soonest first.
export const useReservations = (filter: ReservationsFilter) =>
  useQuery({
    queryKey: [...RESERVATIONS_KEY, "list", filter],
    queryFn: async () =>
      (await apiClient.get<ApiPaginated<Reservation>>("/reservations", { params: params(filter) }))
        .data,
    placeholderData: keepPreviousData,
    // From after To can't match anything, so don't ask: the last list stays on screen.
    enabled: !(filter.from && filter.to && filter.from > filter.to),
  });

// One reservation by id, for a link that opens it (?open=<id>, from a notification).
// Not kept after the dialog closes (gcTime 0): someone else may change it meanwhile,
// and the dialog must never open with an old copy it could save back.
export const useReservation = (id: string | null) =>
  useQuery({
    queryKey: [...RESERVATIONS_KEY, "one", id],
    queryFn: async () =>
      (await apiClient.get<ApiSuccess<Reservation>>(`/reservations/${id}`)).data.data,
    enabled: Boolean(id),
    retry: false,
    gcTime: 0,
  });

// Sessions that were moved to another time on one clinic day ("YYYY-MM-DD"),
// the latest move first.
export const useRescheduleNews = (date: string) =>
  useQuery({
    queryKey: [...RESERVATIONS_KEY, "reschedules", date],
    queryFn: async () =>
      (
        await apiClient.get<ApiSuccess<RescheduleNews[]>>("/reservations/reschedules", {
          params: { date },
        })
      ).data.data,
  });

// Active physiotherapists who are free for a whole session at that moment. The
// reservation itself is left out, so its own physiotherapist still counts as free.
export const useFreeTherapists = (
  scheduledAt: string,
  reservationId: string | undefined,
  enabled: boolean,
) =>
  useQuery({
    enabled,
    queryKey: ["therapists", "free", scheduledAt, reservationId],
    queryFn: async () =>
      (
        await apiClient.get<ApiSuccess<Therapist[]>>("/therapists/free", {
          params: { scheduledAt, ...(reservationId && { excludeReservationId: reservationId }) },
        })
      ).data.data,
  });

// After a change, refresh every reservations list (and the dashboard calendar), the
// dashboard counts, and who is free.
export const useReservationMutations = () => {
  const queryClient = useQueryClient();
  const onSettled = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: RESERVATIONS_KEY }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["therapists", "free"] }),
      queryClient.invalidateQueries({ queryKey: ["public", "reservations"] }),
    ]);
  return {
    update: useMutation({
      mutationFn: async ({ id, input }: { id: string; input: ReservationUpdate }) =>
        (await apiClient.put<ApiSuccess<Reservation>>(`/reservations/${id}`, input)).data.data,
      onSettled,
    }),
    // Staff book a session for someone: accepted at once with the physiotherapist.
    create: useMutation({
      mutationFn: async (input: StaffReservationInput) =>
        (await apiClient.post<ApiSuccess<Reservation>>("/reservations/staff", input)).data.data,
      // Refresh the lists in the background, so the dialog closes as soon as it's saved.
      onSettled: () => void onSettled(),
    }),
    // A physiotherapist takes a pending request: it becomes their accepted session.
    take: useMutation({
      mutationFn: async (id: string) =>
        (await apiClient.post<ApiSuccess<Reservation>>(`/reservations/${id}/take`, {})).data.data,
      onSettled,
    }),
  };
};

// Every waiting and confirmed session from one clinic day to another ("YYYY-MM-DD"),
// all pages, for the calendar. Declined and cancelled ones are never asked for. No
// placeholder data: while another day loads, the old day's sessions must not show
// under the new date.
export const useCalendarSessions = (from: string, to: string) =>
  useQuery({
    queryKey: [...RESERVATIONS_KEY, "calendar", from, to],
    queryFn: async () => {
      const [waiting, confirmed] = await Promise.all([
        allPages({ from, to, status: "pending" }),
        allPages({ from, to, status: "accepted" }),
      ]);
      return [...waiting, ...confirmed];
    },
  });
