import { useState } from "react";
import { Box, Button, ButtonBase, Pagination, Stack, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import type { PatientSummary } from "@shared/api-types";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { useNotify } from "@/components/notifications/useNotify";
import { useAuth } from "@/features/auth/useAuth";
import { useReports } from "@/features/reports/api";
import { formatDay } from "@/features/reports/format";
import { ProgressChip } from "@/features/reports/ProgressChip";
import { ReportDialog } from "@/features/reports/ReportDialog";

const PAGE_SIZE = 5;

// The patient's reports on their page, newest first, five at a time. Each row opens
// the report. Users who may write reports can add one for this patient from here.
export const PatientReports = ({
  patient,
  reportsPath,
}: {
  patient: PatientSummary;
  reportsPath: string; // "/admin/reports" or "/therapist/reports"
}) => {
  const { t, i18n } = useTranslation();
  const isRtl = useTheme().direction === "rtl";
  const navigate = useNavigate();
  const notify = useNotify();
  const { user } = useAuth();
  const canWrite = Boolean(user?.privileges.includes("reports.edit"));
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const reports = useReports({
    page,
    limit: PAGE_SIZE,
    search: "",
    progress: "",
    from: "",
    to: "",
    patientId: patient.id,
  });
  // The arrow points the way the page reads: right in English, left in Arabic.
  const Arrow = isRtl ? ChevronLeft : ChevronRight;

  let body;
  if (reports.isPending) {
    body = <LoadingState label={t("common.loading")} minHeight={120} />;
  } else if (reports.isError) {
    body = (
      <ErrorState
        title={t("patientsAdmin.reportsError")}
        retryLabel={t("patientsAdmin.retry")}
        onRetry={() => void reports.refetch()}
      />
    );
  } else if (reports.data.data.length === 0) {
    body = <EmptyState title={t("patientsAdmin.noReports")} />;
  } else {
    const { data: list, meta } = reports.data;
    body = (
      <>
        {/* Rows split by thin lines instead of boxes inside the card. */}
        <Stack sx={{ mx: { xs: -1, md: -1.5 } }}>
          {list.map((r) => (
            <ButtonBase
              key={r.id}
              component={RouterLink}
              to={`${reportsPath}/${r.id}`}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 2,
                px: { xs: 1, md: 1.5 },
                py: 1.5,
                textAlign: "start",
                borderRadius: 2,
                "& + &": { borderTop: 1, borderColor: "divider", borderRadius: 0 },
                "&:hover": { bgcolor: "action.hover" },
                "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main" },
              }}
            >
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 0.5 }}
                >
                  <Typography sx={{ fontWeight: 700 }}>
                    {formatDay(r.date, i18n.language)}
                  </Typography>
                  {r.therapistName && (
                    <Typography color="text.secondary">{r.therapistName}</Typography>
                  )}
                  <ProgressChip progress={r.progress} />
                </Stack>
                <Typography
                  color="text.secondary"
                  dir="auto"
                  noWrap
                  sx={{ mt: 0.25, textAlign: "left" }}
                >
                  {r.diagnosis}
                </Typography>
              </Box>
              <Box sx={{ display: "flex", color: "primary.main" }}>
                <Arrow size={20} />
              </Box>
            </ButtonBase>
          ))}
        </Stack>
        {meta.totalPages > 1 && (
          <Pagination
            count={meta.totalPages}
            page={page}
            onChange={(_, value) => setPage(value)}
            color="primary"
            size="small"
            sx={{ mt: 2, "& ul": { justifyContent: "center" } }}
          />
        )}
      </>
    );
  }

  return (
    <>
      {body}
      {canWrite && (
        <Button
          variant="outlined"
          startIcon={<Plus size={18} />}
          onClick={() => setAdding(true)}
          sx={{ mt: 2 }}
        >
          {t("reportsAdmin.add")}
        </Button>
      )}
      {adding && (
        <ReportDialog
          report={null}
          patient={patient}
          onClose={() => setAdding(false)}
          onSaved={(r) => {
            setAdding(false);
            notify.success(t("reportsAdmin.saved"));
            navigate(`${reportsPath}/${r.id}`);
          }}
        />
      )}
    </>
  );
};
