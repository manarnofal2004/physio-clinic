import { Chip } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { ReservationStatus } from "@shared/api-types";

// Honey while waiting, olive when accepted, red when declined, grey when cancelled:
// the same colours the patient sees in "My reservations".
const COLORS: Record<ReservationStatus, "warning" | "primary" | "error" | "default"> = {
  pending: "warning",
  accepted: "primary",
  rejected: "error",
  cancelled: "default",
};

export const ReservationStatusChip = ({ status }: { status: ReservationStatus }) => {
  const { t } = useTranslation();
  return (
    <Chip
      size="small"
      variant="outlined"
      color={COLORS[status]}
      label={t(`reservationsAdmin.statuses.${status}`)}
    />
  );
};
