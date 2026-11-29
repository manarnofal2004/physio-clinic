import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import {
  RESERVATION_STATUSES,
  type Reservation,
  type ReservationStatus,
  type ReservationUpdate,
} from "@shared/api-types";
import { clinicTime } from "@/features/dashboard/format";
import { ApiError } from "@/lib/api/apiError";
import { useFreeTherapists, useReservationMutations } from "./api";
import { sessionDay } from "./format";
import { ReservationStatusChip } from "./ReservationStatusChip";

// Accept, decline or cancel a reservation, choose its physiotherapist and write staff
// notes. The parent opens it only when needed, so every opening starts fresh.
export const ManageReservationDialog = ({
  reservation: r,
  onClose,
  onSaved,
}: {
  reservation: Reservation;
  onClose: () => void;
  onSaved: (reservation: Reservation) => void;
}) => {
  const { t, i18n } = useTranslation();
  const { update } = useReservationMutations();
  const [status, setStatus] = useState<ReservationStatus>(r.status);
  const [therapistId, setTherapistId] = useState(r.therapistId ?? "");
  const [adminNotes, setAdminNotes] = useState(r.adminNotes ?? "");
  // Field errors show only after the first try to save.
  const [tried, setTried] = useState(false);

  // Only an accepted session needs a physiotherapist, so only then ask who is free.
  const accepting = status === "accepted";
  const free = useFreeTherapists(r.scheduledAt, r.id, accepting);
  const missingTherapist = accepting && !therapistId;

  const when = (iso: string) => `${sessionDay(iso, i18n.language)} · ${clinicTime(iso)}`;

  // The server's reason when a save fails: the time or physiotherapist is no longer
  // free, or anything else.
  const errorText =
    update.error instanceof ApiError && update.error.code === "SLOT_UNAVAILABLE"
      ? t("reservationsAdmin.errors.slotUnavailable")
      : t("reservationsAdmin.errors.failed");

  const save = async () => {
    setTried(true);
    if (missingTherapist) return;
    const input: ReservationUpdate = {
      status,
      adminNotes,
      ...(accepting && { therapistId }),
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
        {/* Who and when, read only */}
        <Box sx={{ mb: 3 }}>
          <Stack
            direction="row"
            spacing={1}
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
              {t("reservationsAdmin.reviewedAt", { when: sessionDay(r.reviewedAt, i18n.language) })}
            </Typography>
          )}
          {r.notes && (
            <Typography variant="body2" sx={{ mt: 1.5, whiteSpace: "pre-wrap" }}>
              <Box component="span" sx={{ fontWeight: 600 }}>
                {t("reservationsAdmin.notes")}:
              </Box>{" "}
              {r.notes}
            </Typography>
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

          {accepting && (
            <TextField
              select
              label={t("reservationsAdmin.therapist")}
              value={free.data?.some((th) => th.id === therapistId) ? therapistId : ""}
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
    </Dialog>
  );
};
