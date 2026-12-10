import { alpha, Chip } from "@mui/material";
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
  const color = COLORS[status];
  return (
    <Chip
      size="small"
      variant="filled"
      sx={(theme) => {
        if (color === "default") return {};
        const shade = theme.palette[color];
        const isDark = theme.palette.mode === "dark";
        return {
          bgcolor: alpha(shade.main, 0.16),
          color: isDark ? shade.main : shade.dark,
        };
      }}
      label={t(`reservationsAdmin.statuses.${status}`)}
    />
  );
};
