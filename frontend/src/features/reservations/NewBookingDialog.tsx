import { useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import type { Reservation } from "@shared/api-types";
import { ErrorState } from "@/components";
import { isValidPhone } from "@/features/booking/bookingSchema";
import { useAvailability, useDateOptions } from "@/features/booking/hooks";
import { clinicDayLabel } from "@/lib/dates";
import { ApiError } from "@/lib/api/apiError";
import { useFreeTherapists, useReservationMutations } from "./api";

// Booking a session for someone at the front desk (a phone call): name, phone, age,
// a free day and time, and a physiotherapist who is free then. It is saved as
// accepted at once; the visitor limits of the website form don't apply.
export const NewBookingDialog = ({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (reservation: Reservation) => void;
}) => {
  const { t, i18n } = useTranslation();
  const { create } = useReservationMutations();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [day, setDay] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [therapistId, setTherapistId] = useState("");
  const [notes, setNotes] = useState("");
  // Field errors show only after the first try to save.
  const [tried, setTried] = useState(false);

  const dateOptions = useDateOptions();
  const availability = useAvailability(day);
  const free = useFreeTherapists(scheduledAt, undefined, Boolean(scheduledAt));
  const times = day ? (availability.data?.slots ?? []) : [];
  const failedLists = [dateOptions, availability, free].filter((list) => list.isError);

  const ageNumber = Number(age);
  // The same rules as the server (and the website booking form).
  const name = fullName.trim();
  const errors = {
    fullName: name.length < 2 || name.length > 120 ? t("booking.errors.fullName") : "",
    phone: !isValidPhone(phone.trim()) ? t("booking.errors.phone") : "",
    age:
      age === "" || !Number.isInteger(ageNumber) || ageNumber < 0 || ageNumber > 120
        ? t("booking.errors.age")
        : "",
    day: !day ? t("booking.errors.date") : "",
    time: !scheduledAt ? t("reservationsAdmin.errors.time") : "",
    notes: notes.trim().length > 2000 ? t("booking.errors.notes") : "",
    therapist: !free.data?.some((th) => th.id === therapistId)
      ? t("reservationsAdmin.errors.therapist")
      : "",
  };
  const invalid = Object.values(errors).some(Boolean);
  const show = (key: keyof typeof errors) => (tried && errors[key] ? errors[key] : undefined);

  const errorText =
    create.error instanceof ApiError && create.error.code === "SLOT_UNAVAILABLE"
      ? t("reservationsAdmin.errors.slotUnavailable")
      : t("reservationsAdmin.errors.failed");

  const save = async () => {
    setTried(true);
    if (invalid) return;
    try {
      onSaved(
        await create.mutateAsync({
          fullName: fullName.trim(),
          phone: phone.trim(),
          age: ageNumber,
          scheduledAt,
          therapistId,
          ...(notes.trim() && { notes: notes.trim() }),
        }),
      );
    } catch {
      // create.isError is now true, and the alert below explains it
    }
  };

  return (
    <Dialog open onClose={create.isPending ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t("reservationsAdmin.newBooking.title")}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label={t("booking.fullName")}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            error={Boolean(show("fullName"))}
            helperText={show("fullName")}
            required
            autoFocus
          />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField
              label={t("booking.phone")}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              error={Boolean(show("phone"))}
              helperText={show("phone")}
              required
              fullWidth
              slotProps={{ htmlInput: { dir: "ltr", inputMode: "tel" } }}
            />
            <TextField
              label={t("booking.age")}
              value={age}
              onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))}
              error={Boolean(show("age"))}
              helperText={show("age")}
              required
              sx={{ width: { sm: 140 } }}
              slotProps={{ htmlInput: { inputMode: "numeric" } }}
            />
          </Stack>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField
              select
              fullWidth
              label={t("reservationsAdmin.day")}
              value={day}
              onChange={(e) => {
                // Another day clears the time and the physiotherapist.
                setDay(e.target.value);
                setScheduledAt("");
                setTherapistId("");
              }}
              error={Boolean(show("day"))}
              helperText={show("day")}
              required
            >
              {(dateOptions.data ?? []).map((d) => (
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
              onChange={(e) => {
                setScheduledAt(e.target.value);
                setTherapistId("");
              }}
              disabled={!day}
              error={Boolean(show("time"))}
              helperText={
                show("time") ??
                (day && availability.data && times.length === 0
                  ? t("reservationsAdmin.noSlots")
                  : undefined)
              }
              required
            >
              {times.map((s) => (
                <MenuItem key={s.scheduledAt} value={s.scheduledAt}>
                  <bdi dir="ltr">{s.time}</bdi>
                </MenuItem>
              ))}
            </TextField>
          </Stack>
          <TextField
            select
            label={t("reservationsAdmin.therapist")}
            value={therapistId}
            onChange={(e) => setTherapistId(e.target.value)}
            disabled={!scheduledAt}
            error={Boolean(show("therapist"))}
            helperText={
              show("therapist") ??
              (scheduledAt && free.data?.length === 0
                ? t("reservationsAdmin.noFreeTherapist")
                : undefined)
            }
            required
          >
            {(free.data ?? []).map((th) => (
              <MenuItem key={th.id} value={th.id}>
                {th.fullName}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label={t("booking.notes")}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            error={Boolean(show("notes"))}
            helperText={show("notes")}
            multiline
            minRows={2}
            maxRows={4}
          />
          {failedLists.length > 0 && (
            <ErrorState
              title={t("reservationsAdmin.newBooking.listsFailed")}
              retryLabel={t("reservationsAdmin.retry")}
              onRetry={() => failedLists.forEach((list) => void list.refetch())}
            />
          )}
          {create.isError && <Alert severity="error">{errorText}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} disabled={create.isPending}>
          {t("reservationsAdmin.close")}
        </Button>
        <Button variant="contained" onClick={() => void save()} loading={create.isPending}>
          {t("reservationsAdmin.newBooking.save")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
