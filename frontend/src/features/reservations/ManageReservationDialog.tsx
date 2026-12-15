import { Fragment, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, useLocation } from "react-router-dom";
import {
  RESERVATION_STATUSES,
  type Privilege,
  type Reservation,
  type ReservationStatus,
  type ReservationUpdate,
} from "@shared/api-types";
import { ErrorState, useNotify } from "@/components";
import { useAuth } from "@/features/auth/useAuth";
import { useAvailability, useDateOptions } from "@/features/booking/hooks";
import { usePatientsByPhone } from "@/features/patients/api";
import { PatientDialog } from "@/features/patients/PatientDialog";
import { clinicDay, clinicDayLabel, clinicTime } from "@/lib/dates";
import { ApiError } from "@/lib/api/apiError";
import { useFreeTherapists, useReservationMutations } from "./api";
import { ReservationStatusChip } from "./ReservationStatusChip";

// Accept, decline or cancel a reservation, choose its physiotherapist and write staff
// notes. The parent opens it only when needed, so every opening starts fresh.
export const ManageReservationDialog = ({
  reservation: r,
  onClose,
  onSaved,
  onShowNewer,
}: {
  reservation: Reservation;
  onClose: () => void;
  onSaved: (reservation: Reservation) => void;
  // Set when someone else changed this booking while the dialog was open.
  onShowNewer?: () => void;
}) => {
  const { t, i18n } = useTranslation();
  const { update } = useReservationMutations();
  const [status, setStatus] = useState<ReservationStatus>(r.status);
  const [therapistId, setTherapistId] = useState(r.therapistId ?? "");
  const [adminNotes, setAdminNotes] = useState(r.adminNotes ?? "");
  // The day and time start on the reservation's own; another day clears the time.
  const originalDay = clinicDay(r.scheduledAt);
  const [day, setDay] = useState(originalDay);
  const [scheduledAt, setScheduledAt] = useState(r.scheduledAt);
  // Field errors show only after the first try to save.
  const [tried, setTried] = useState(false);

  // Add the person as a patient without leaving this dialog (needs patients.edit), and
  // warn when a patient with this phone already exists (needs patients.view).
  const { user } = useAuth();
  const notify = useNotify();
  const { pathname } = useLocation();
  const can = (privilege: Privilege) =>
    user?.role === "admin" || Boolean(user?.privileges.includes(privilege));
  const [addingPatient, setAddingPatient] = useState(false);
  // Set once a patient is saved from here, so the same person isn't added twice.
  const [patientAdded, setPatientAdded] = useState(false);
  const samePhone = usePatientsByPhone(r.phone, can("patients.view"));
  const patientsPath = `${pathname.startsWith("/therapist") ? "/therapist" : "/admin"}/patients`;

  const dateOptions = useDateOptions();
  const availability = useAvailability(day);

  // Bookable days, plus the reservation's own day when it isn't one (a past day).
  const days = dateOptions.data?.includes(originalDay)
    ? dateOptions.data
    : [originalDay, ...(dateOptions.data ?? [])];

  // That day's free times. The reservation's own time is added by hand: an accepted
  // session blocks its own time, so the server never lists it as free.
  const slots = availability.data?.slots ?? [];
  const times =
    day === originalDay && !slots.some((s) => s.scheduledAt === r.scheduledAt)
      ? [{ time: clinicTime(r.scheduledAt), scheduledAt: r.scheduledAt }, ...slots].sort((a, b) =>
          a.scheduledAt.localeCompare(b.scheduledAt),
        )
      : slots;
  const missingTime = !scheduledAt;

  // Only an accepted session needs a physiotherapist, so only then ask who is free
  // at the chosen time.
  const accepting = status === "accepted";
  const free = useFreeTherapists(scheduledAt, r.id, accepting && !missingTime);
  // The chosen physiotherapist must be free at that time, not just chosen earlier.
  const therapistFree = free.data?.some((th) => th.id === therapistId) ?? false;
  const missingTherapist = accepting && !therapistFree;
  // Lists that didn't load. Without a message their fields would only look empty.
  const failedLists = [dateOptions, availability, free].filter((list) => list.isError);
  const when = (iso: string) => `${clinicDayLabel(iso, i18n.language)} · ${clinicTime(iso)}`;

  // The server's reason when a save fails: the time or physiotherapist is no longer
  // free, or anything else.
  const errorText =
    update.error instanceof ApiError && update.error.code === "SLOT_UNAVAILABLE"
      ? t("reservationsAdmin.errors.slotUnavailable")
      : t("reservationsAdmin.errors.failed");

  const save = async () => {
    setTried(true);
    if (missingTime || missingTherapist) return;
    const input: ReservationUpdate = {
      status,
      adminNotes,
      ...(accepting && { therapistId }),
      // Only a new time is sent: the server then keeps the old one in previousScheduledAt.
      ...(scheduledAt !== r.scheduledAt && { scheduledAt }),
    };
    try {
      onSaved(await update.mutateAsync({ id: r.id, input }));
    } catch {
      // update.isError is now true, and the alert below explains it
    }
  };

  return (
    <Dialog open onClose={update.isPending ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t("reservationsAdmin.manageTitle")}</DialogTitle>
      <DialogContent>
        {onShowNewer && (
          <Alert
            severity="warning"
            sx={{ mb: 2 }}
            action={
              <Button color="inherit" size="small" onClick={onShowNewer}>
                {t("reservationsAdmin.showNewer")}
              </Button>
            }
          >
            {t("reservationsAdmin.changedElsewhere")}
          </Alert>
        )}
        {/* Who and when, read only */}
        <Box sx={{ mb: 3 }}>
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 1 }}
          >
            <Typography sx={{ fontWeight: 700 }}>{r.fullName}</Typography>
            <ReservationStatusChip status={r.status} />
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {when(r.scheduledAt)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            <Box component="span" dir="ltr">
              {r.phone}
            </Box>
            {" · "}
            {t("reservationsAdmin.age")}: {r.age}
          </Typography>
          {r.previousScheduledAt && (
            <Typography variant="body2" sx={{ color: "warning.dark", mt: 0.5 }}>
              {t("reservationsAdmin.movedFrom", { when: when(r.previousScheduledAt) })}
            </Typography>
          )}
          {r.reviewedAt && (
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
              {t("reservationsAdmin.reviewedAt", {
                when: clinicDayLabel(r.reviewedAt, i18n.language),
              })}
            </Typography>
          )}
          {r.notes && (
            <Typography variant="body2" sx={{ mt: 1.5, whiteSpace: "pre-wrap" }}>
              <Box component="span" sx={{ fontWeight: 600 }}>
                {t("reservationsAdmin.notes")}:
              </Box>{" "}
              <bdi>{r.notes}</bdi>
            </Typography>
          )}
          {!patientAdded && samePhone.data && samePhone.data.length > 0 && (
            <Alert severity="info" sx={{ mt: 1.5 }}>
              {t("reservationsAdmin.samePhone")}{" "}
              {samePhone.data.map((p, i) => (
                <Fragment key={p.id}>
                  {i > 0 && " · "}
                  <Link
                    component={RouterLink}
                    to={`${patientsPath}/${p.id}`}
                    target="_blank"
                    rel="noopener"
                  >
                    <bdi>{p.fullName}</bdi>
                  </Link>
                </Fragment>
              ))}
            </Alert>
          )}
          {can("patients.edit") && !patientAdded && (
            <Button
              size="small"
              startIcon={<UserPlus size={18} />}
              onClick={() => setAddingPatient(true)}
              sx={{ mt: 1.5 }}
            >
              {t("patientsAdmin.add")}
            </Button>
          )}
        </Box>

        {/* What staff can change */}
        <Stack spacing={2.5}>
          <TextField
            select
            label={t("reservationsAdmin.statusLabel")}
            value={status}
            onChange={(e) => setStatus(e.target.value as ReservationStatus)}
          >
            {RESERVATION_STATUSES.map((s) => (
              <MenuItem key={s} value={s}>
                {t(`reservationsAdmin.statuses.${s}`)}
              </MenuItem>
            ))}
          </TextField>

          {/* Move it: another day, then one of that day's free times */}
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField
              select
              fullWidth
              label={t("reservationsAdmin.day")}
              value={day}
              onChange={(e) => {
                setDay(e.target.value);
                setScheduledAt("");
              }}
              disabled={dateOptions.isPending}
            >
              {days.map((d) => (
                <MenuItem key={d} value={d}>
                  {clinicDayLabel(`${d}T12:00:00Z`, i18n.language)}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              fullWidth
              label={t("reservationsAdmin.time")}
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              disabled={availability.isPending || times.length === 0}
              error={tried && missingTime}
              helperText={
                availability.isSuccess && times.length === 0
                  ? t("reservationsAdmin.noSlots")
                  : tried && missingTime
                    ? t("reservationsAdmin.errors.time")
                    : undefined
              }
            >
              {times.map((s) => (
                <MenuItem key={s.scheduledAt} value={s.scheduledAt}>
                  {s.time}
                </MenuItem>
              ))}
            </TextField>
          </Stack>

          {accepting && (
            <TextField
              select
              label={t("reservationsAdmin.therapist")}
              value={therapistFree ? therapistId : ""}
              onChange={(e) => setTherapistId(e.target.value)}
              disabled={free.isPending}
              error={tried && missingTherapist}
              helperText={
                free.data?.length === 0
                  ? t("reservationsAdmin.noFreeTherapist")
                  : tried && missingTherapist
                    ? t("reservationsAdmin.errors.therapist")
                    : undefined
              }
            >
              {(free.data ?? []).map((th) => (
                <MenuItem key={th.id} value={th.id}>
                  {th.fullName}
                </MenuItem>
              ))}
            </TextField>
          )}

          <TextField
            label={t("reservationsAdmin.adminNotes")}
            value={adminNotes}
            onChange={(e) => setAdminNotes(e.target.value)}
            multiline
            minRows={3}
            slotProps={{ htmlInput: { maxLength: 2000 } }}
          />
          {failedLists.length > 0 && (
            <ErrorState
              title={t("reservationsAdmin.errors.lists")}
              retryLabel={t("reservationsAdmin.retry")}
              onRetry={() => failedLists.forEach((list) => void list.refetch())}
            />
          )}
          {update.isError && <Alert severity="error">{errorText}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={update.isPending}>
          {t("reservationsAdmin.close")}
        </Button>
        <Button variant="contained" onClick={() => void save()} loading={update.isPending}>
          {t("reservationsAdmin.save")}
        </Button>
      </DialogActions>

      {/* Opens on top. Saving closes it and comes back here, to accept the booking. */}
      {addingPatient && (
        <PatientDialog
          patient={null}
          prefill={{
            fullName: r.fullName,
            phone: r.phone,
            age: String(r.age),
            // Staff see where the text came from, and can edit or remove it.
            notes: r.notes ? `${t("reservationsAdmin.fromBooking")}\n${r.notes}` : "",
          }}
          onClose={() => setAddingPatient(false)}
          onSaved={() => {
            setAddingPatient(false);
            setPatientAdded(true);
            notify.success(t("patientsAdmin.saved"));
          }}
        />
      )}
    </Dialog>
  );
};
