import { useState } from "react";
import { Button, ListItemIcon, ListItemText, Menu, MenuItem } from "@mui/material";
import { ChevronDown, Download, FileSpreadsheet, FileText } from "lucide-react";
import { useTranslation } from "react-i18next";

export type ExportFormat = "xlsx" | "csv";

// One "Export" button with two choices: a styled Excel file in the clinic's colours,
// or a plain CSV. `onExport` downloads the file; the button spins until it is done.
// `disabled` turns it off, for example while the page's filters are wrong.
export const ExportMenu = ({
  onExport,
  disabled = false,
}: {
  onExport: (format: ExportFormat) => Promise<void>;
  disabled?: boolean;
}) => {
  const { t } = useTranslation();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [busy, setBusy] = useState(false);

  const pick = (format: ExportFormat) => {
    setAnchor(null);
    setBusy(true);
    void onExport(format).finally(() => setBusy(false));
  };

  return (
    <>
      <Button
        startIcon={<Download size={18} />}
        endIcon={<ChevronDown size={16} />}
        loading={busy}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ whiteSpace: "nowrap" }}
      >
        {t("exportMenu.label")}
      </Button>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => pick("xlsx")}>
          <ListItemIcon>
            <FileSpreadsheet size={18} />
          </ListItemIcon>
          <ListItemText primary={t("exportMenu.xlsx")} secondary={t("exportMenu.xlsxHint")} />
        </MenuItem>
        <MenuItem onClick={() => pick("csv")}>
          <ListItemIcon>
            <FileText size={18} />
          </ListItemIcon>
          <ListItemText primary={t("exportMenu.csv")} secondary={t("exportMenu.csvHint")} />
        </MenuItem>
      </Menu>
    </>
  );
};
