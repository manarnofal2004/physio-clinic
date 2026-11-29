import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ApiPaginated, Reservation, ReservationStatus } from "@shared/api-types";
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
  });
