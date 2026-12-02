import { Button } from "@mui/material";
import { FunnelX } from "lucide-react";
import { useTranslation } from "react-i18next";

// Resets a list's filters in one click. Pages show it only while a filter is set.
export const ClearFiltersButton = ({ onClick }: { onClick: () => void }) => {
  const { t } = useTranslation();

  return (
    <Button
      startIcon={<FunnelX size={18} />}
      onClick={onClick}
      sx={{ alignSelf: "flex-start", minHeight: 40, flexShrink: 0, whiteSpace: "nowrap" }}
    >
      {t("common.clearFilters")}
    </Button>
  );
};
