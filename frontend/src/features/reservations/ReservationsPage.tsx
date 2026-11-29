import { useState } from "react";
import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { Reservation } from "@shared/api-types";
import { DataTable, type DataTableColumn } from "@/components/data-table/DataTable";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { PageHeader } from "@/components/layout/PageHeader";
import { clinicDay, clinicTime } from "@/features/dashboard/format";
import { useTherapistOptions } from "@/features/users/api";
import { useReservations, type ReservationsFilter } from "./api";
import { sessionDay } from "./format";
import { ReservationStatusChip } from "./ReservationStatusChip";

// Booking requests and sessions for the staff, soonest first, from today on unless
// the filters say otherwise.
export const ReservationsPage = () => {
  const { t, i18n } = useTranslation();
  const today = clinicDay(new Date());
  const [filter, setFilter] = useState<ReservationsFilter>({
    page: 1,
    limit: 10,
    status: "",
    therapistId: "",
    from: today,
    to: "",
  });
  const reservations = useReservations(filter);
  const therapists = useTherapistOptions();
  // Anything other than the default "from today on".
  const filtered = Boolean(
    filter.status || filter.therapistId || filter.to || filter.from !== today,
  );

  // The physiotherapist's name, "Not assigned" when there is none, and a dash while
  // the list of names is still loading.
  const therapistName = (id: string | null) => {
    if (!id) return t("reservationsAdmin.noTherapist");
    return therapists.data?.find((th) => th.id === id)?.fullName ?? "—";
  };

  const columns: DataTableColumn<Reservation>[] = [
    {
      id: "when",
      header: t("reservationsAdmin.when"),
      render: (r) => (
        <Box>
          <Typography sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
            {sessionDay(r.scheduledAt, i18n.language)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {clinicTime(r.scheduledAt)}
          </Typography>
        </Box>
      ),
    },
    {
      id: "name",
      header: t("reservationsAdmin.name"),
      render: (r) => <Typography sx={{ fontWeight: 600 }}>{r.fullName}</Typography>,
    },
    {
      id: "phone",
      header: t("reservationsAdmin.phone"),
      render: (r) => (
        <Typography variant="body2" dir="ltr" sx={{ textAlign: "start" }}>
          {r.phone}
        </Typography>
      ),
    },
    {
      id: "age",
      header: t("reservationsAdmin.age"),
      render: (r) => <Typography variant="body2">{r.age}</Typography>,
    },
    {
      id: "therapist",
      header: t("reservationsAdmin.therapist"),
      render: (r) => (
        <Typography variant="body2" color={r.therapistId ? "text.primary" : "text.secondary"}>
          {therapistName(r.therapistId)}
        </Typography>
      ),
    },
    {
      id: "status",
      header: t("reservationsAdmin.statusLabel"),
      render: (r) => <ReservationStatusChip status={r.status} />,
    },
  ];

  return (
    <Box sx={{ maxWidth: 1100 }}>
      <PageHeader title={t("reservationsAdmin.title")} subtitle={t("reservationsAdmin.subtitle")} />

      {reservations.isError ? (
        <ErrorState
          title={t("reservationsAdmin.errors.load")}
          retryLabel={t("reservationsAdmin.retry")}
          onRetry={() => void reservations.refetch()}
        />
      ) : (
        <DataTable
          ariaLabel={t("reservationsAdmin.title")}
          columns={columns}
          rows={reservations.data?.data ?? []}
          getRowId={(r) => r.id}
          total={reservations.data?.meta.total ?? 0}
          page={filter.page - 1}
          rowsPerPage={filter.limit}
          onPageChange={(p) => setFilter((f) => ({ ...f, page: p + 1 }))}
          onRowsPerPageChange={(n) => setFilter((f) => ({ ...f, limit: n, page: 1 }))}
          emptyState={
            reservations.isPending ? (
              <LoadingState label={t("common.loading")} />
            ) : (
              // "No match" only makes sense after a filter.
              <EmptyState
                title={t(filtered ? "reservationsAdmin.empty" : "reservationsAdmin.none")}
                description={t(
                  filtered ? "reservationsAdmin.emptyHint" : "reservationsAdmin.noneHint",
                )}
              />
            )
          }
        />
      )}
    </Box>
  );
};
