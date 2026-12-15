import { useEffect, useState } from "react";
import {
  Box,
  Button,
  MenuItem,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { CalendarDays, CalendarPlus, List } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { RESERVATION_STATUSES, type Reservation, type ReservationStatus } from "@shared/api-types";
import { DataTable, type DataTableColumn } from "@/components/data-table/DataTable";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { ClearFiltersButton } from "@/components/form/ClearFiltersButton";
import { DateInput } from "@/components/form/DateInput";
import { PageHeader } from "@/components/layout/PageHeader";
import { useNotify } from "@/components/notifications/useNotify";
import { useAuth } from "@/features/auth/useAuth";
import { clinicDay, clinicDayLabel, clinicTime } from "@/lib/dates";
import { useTherapistOptions } from "@/features/users/api";
import { ApiError } from "@/lib/api/apiError";
import {
  useReservation,
  useReservationMutations,
  useReservations,
  type ReservationsFilter,
} from "./api";
import { CalendarView } from "./CalendarView";
import { ManageReservationDialog } from "./ManageReservationDialog";
import { NewBookingDialog } from "./NewBookingDialog";
import { RescheduleNews } from "./RescheduleNews";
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
  const notify = useNotify();
  const { user } = useAuth();
  // Only staff who may accept, decline and reschedule can open a reservation.
  const canManage = Boolean(user?.privileges.includes("reservations.manage"));
  const [managing, setManaging] = useState<Reservation | null>(null);
  // A link with ?open=<id> (from a notification) opens that reservation at once.
  const [searchParams, setSearchParams] = useSearchParams();
  const openId = canManage ? searchParams.get("open") : null;
  const linked = useReservation(openId);
  // Only data fetched for this opening shows, never a copy kept from before.
  const fresh = linked.isFetchedAfterMount ? linked.data : undefined;
  // The dialog keeps the copy it opened with: a refresh behind it must not change the
  // chip and time at the top while the fields below keep the old values (or lose what
  // was typed). If the booking changed meanwhile, the dialog says so (see `newer`).
  const [opened, setOpened] = useState<Reservation | null>(null);
  if (fresh && opened?.id !== fresh.id) setOpened(fresh);
  if (!openId && opened) setOpened(null);
  const shown = managing ?? (openId ? opened : null);
  // Someone else saved this booking after it opened: the dialog offers the new version.
  const newer = !managing && opened && fresh && fresh.updatedAt !== opened.updatedAt ? fresh : null;
  const dropOpenParam = () => {
    if (searchParams.has("open")) {
      const next = new URLSearchParams(searchParams);
      next.delete("open");
      setSearchParams(next, { replace: true });
    }
  };
  const closeManage = () => {
    setManaging(null);
    setOpened(null);
    dropOpenParam();
  };
  // A notification for a booking that can't be loaded (a wrong link, or the network
  // failed) says so instead of showing nothing. Only before it opens: a failed refresh
  // behind an open dialog keeps the dialog and what was typed.
  const openFailed = Boolean(openId) && linked.isError && !opened;
  useEffect(() => {
    if (!openFailed) return;
    notify.error(t("reservationsAdmin.openFailed"));
    dropOpenParam();
    // dropOpenParam changes every render; this runs once per failed opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openFailed]);
  // Booking for someone on the phone, from the button in the header.
  const [booking, setBooking] = useState(false);
  // The list, or one day as a calendar with a column per physiotherapist.
  const [view, setView] = useState<"list" | "calendar">("list");
  // A physiotherapist with the privilege takes pending requests for themselves. The
  // admin has every privilege but isn't a physiotherapist, so they assign one instead.
  const canTake = user?.role === "therapist" && user.privileges.includes("reservations.take");
  const { take } = useReservationMutations();

  const takeIt = (r: Reservation) =>
    take.mutate(r.id, {
      onSuccess: () => notify.success(t("reservationsAdmin.taken")),
      onError: (error) => {
        const code = error instanceof ApiError ? error.code : null;
        notify.error(
          t(
            code === "SLOT_UNAVAILABLE"
              ? "reservationsAdmin.errors.busy"
              : code === "CONFLICT"
                ? "reservationsAdmin.errors.conflict"
                : "reservationsAdmin.errors.failed",
          ),
        );
      },
    });

  // Anything other than the default "from today on".
  const filtered = Boolean(
    filter.status || filter.therapistId || filter.to || filter.from !== today,
  );
  // Changing a filter goes back to the first page.
  const set = (patch: Partial<ReservationsFilter>) =>
    setFilter((f) => ({ ...f, ...patch, page: 1 }));
  const clearFilters = () => set({ status: "", therapistId: "", from: today, to: "" });
  // A typed day can still land outside the calendar's limits, so say so.
  const rangeWrong = Boolean(filter.from && filter.to && filter.from > filter.to);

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
            {clinicDayLabel(r.scheduledAt, i18n.language)}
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
        <Typography variant="body2">
          <bdi dir="ltr">{r.phone}</bdi>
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
    // Only a physiotherapist who may take requests gets this column.
    ...(canTake
      ? [
          {
            id: "take",
            header: "",
            srHeader: t("common.actions"),
            align: "right" as const,
            render: (r: Reservation) =>
              r.status === "pending" ? (
                <Button
                  size="small"
                  variant="outlined"
                  loading={take.isPending && take.variables === r.id}
                  disabled={take.isPending && take.variables !== r.id}
                  onClick={(e) => {
                    // Taking it shouldn't also count as a click on the row.
                    e.stopPropagation();
                    takeIt(r);
                  }}
                >
                  {t("reservationsAdmin.take")}
                </Button>
              ) : null,
          },
        ]
      : []),
  ];

  return (
    <Box sx={{ maxWidth: 1100 }}>
      <PageHeader
        title={t("reservationsAdmin.title")}
        subtitle={t("reservationsAdmin.subtitle")}
        actions={
          canManage && (
            <Button
              variant="contained"
              startIcon={<CalendarPlus size={18} />}
              onClick={() => setBooking(true)}
            >
              {t("reservationsAdmin.newBooking.button")}
            </Button>
          )
        }
      />

      <ToggleButtonGroup
        exclusive
        size="small"
        value={view}
        onChange={(_, v: "list" | "calendar" | null) => v && setView(v)}
        aria-label={t("reservationsAdmin.calendar.viewLabel")}
        sx={{ mb: 2 }}
      >
        <ToggleButton value="list" sx={{ gap: 0.75, px: 1.75 }}>
          <List size={18} />
          {t("reservationsAdmin.calendar.list")}
        </ToggleButton>
        <ToggleButton value="calendar" sx={{ gap: 0.75, px: 1.75 }}>
          <CalendarDays size={18} />
          {t("reservationsAdmin.calendar.calendar")}
        </ToggleButton>
      </ToggleButtonGroup>

      {/* The calendar already shows moved sessions in their own colour, so the news is
          only above the list. */}
      {view === "list" && <RescheduleNews />}
      {view === "calendar" ? (
        <CalendarView
          therapists={therapists.data ?? []}
          therapistsFailed={therapists.isError && !therapists.data}
          onRetryTherapists={() => void therapists.refetch()}
          onOpen={canManage ? setManaging : undefined}
          paused={shown !== null}
        />
      ) : (
        <>
          {/* One column on phones, two from 600px (tablets), one row from 900px. */}
          <Box
            sx={{
              display: { xs: "grid", md: "flex" },
              gridTemplateColumns: { sm: "1fr 1fr" },
              gap: 1.5,
              mb: 2,
              "& > .MuiButton-root": { justifySelf: "start" },
            }}
          >
            <TextField
              select
              size="small"
              label={t("reservationsAdmin.statusLabel")}
              value={filter.status}
              onChange={(e) => set({ status: e.target.value as ReservationStatus | "" })}
              sx={{ minWidth: 160 }}
            >
              <MenuItem value="">{t("reservationsAdmin.allStatuses")}</MenuItem>
              {RESERVATION_STATUSES.map((s) => (
                <MenuItem key={s} value={s}>
                  {t(`reservationsAdmin.statuses.${s}`)}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label={t("reservationsAdmin.therapist")}
              value={filter.therapistId}
              onChange={(e) => set({ therapistId: e.target.value })}
              sx={{ minWidth: 200 }}
            >
              <MenuItem value="">{t("reservationsAdmin.allTherapists")}</MenuItem>
              {(therapists.data ?? []).map((th) => (
                <MenuItem key={th.id} value={th.id}>
                  {th.fullName}
                </MenuItem>
              ))}
            </TextField>
            <DateInput
              size="small"
              clearable
              label={t("reservationsAdmin.from")}
              value={filter.from}
              onChange={(from) => set({ from })}
              max={filter.to || undefined}
              error={rangeWrong || undefined}
            />
            <DateInput
              size="small"
              clearable
              label={t("reservationsAdmin.to")}
              value={filter.to}
              onChange={(to) => set({ to })}
              min={filter.from || undefined}
              error={rangeWrong || undefined}
              helperText={rangeWrong ? t("reservationsAdmin.rangeError") : undefined}
            />
            {filtered && <ClearFiltersButton onClick={clearFilters} />}
          </Box>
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
              onRowClick={canManage ? setManaging : undefined}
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
                    action={filtered && <ClearFiltersButton onClick={clearFilters} />}
                  />
                )
              }
            />
          )}
        </>
      )}
      {booking && (
        <NewBookingDialog
          onClose={() => setBooking(false)}
          onSaved={() => {
            setBooking(false);
            notify.success(t("reservationsAdmin.newBooking.saved"));
          }}
        />
      )}
      {shown && (
        <ManageReservationDialog
          key={`${shown.id}-${shown.updatedAt}`}
          reservation={shown}
          onClose={closeManage}
          onShowNewer={newer ? () => setOpened(newer) : undefined}
          onSaved={() => {
            closeManage();
            notify.success(t("reservationsAdmin.saved"));
          }}
        />
      )}
    </Box>
  );
};
