import { useEffect, useState } from "react";
import { Box, Button, InputAdornment, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { Paperclip, Plus, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import type { Report, ReportProgress } from "@shared/api-types";
import { DataTable, type DataTableColumn } from "@/components/data-table/DataTable";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { ExportMenu } from "@/components/data/ExportMenu";
import { PageHeader } from "@/components/layout/PageHeader";
import { ClearFiltersButton } from "@/components/form/ClearFiltersButton";
import { DateInput } from "@/components/form/DateInput";
import { useNotify } from "@/components/notifications/useNotify";
import { useAuth } from "@/features/auth/useAuth";
import { downloadReports, useReports, type ReportsFilter } from "./api";
import { formatDay } from "./format";
import { ProgressChip } from "./ProgressChip";
import { ReportDialog } from "./ReportDialog";

// The medical reports list: search, filter by progress and dates, export what is shown
// to CSV, and open a report. Users with "write reports" can add one. Used by the admin
// and by physiotherapists (who only see their own patients' reports).
// Date fields start at 170px and grow up to 246px, so the row wraps only when even that does not fit.
const dateSx = { flex: { md: "1 1 170px" }, maxWidth: { md: 246 } };

export const ReportsPage = () => {
  const { t, i18n } = useTranslation();
  const notify = useNotify();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const canEdit = Boolean(user?.privileges.includes("reports.edit"));
  const [typed, setTyped] = useState("");
  const [filter, setFilter] = useState<ReportsFilter>({
    page: 1,
    limit: 10,
    search: "",
    progress: "",
    from: "",
    to: "",
    patientId: "",
  });
  const [adding, setAdding] = useState(false);
  const reports = useReports(filter);
  const set = (patch: Partial<ReportsFilter>) => setFilter((f) => ({ ...f, ...patch, page: 1 }));
  const clearFilters = () => {
    setTyped("");
    set({ search: "", progress: "", from: "", to: "" });
  };
  const filtered = Boolean(filter.search || filter.progress || filter.from || filter.to);
  // A typed day can still land outside the calendar's limits, so say so.
  const rangeWrong = Boolean(filter.from && filter.to && filter.from > filter.to);

  useEffect(() => {
    const id = window.setTimeout(
      () =>
        setFilter((f) => (f.search === typed.trim() ? f : { ...f, search: typed.trim(), page: 1 })),
      350,
    );
    return () => window.clearTimeout(id);
  }, [typed]);

  const columns: DataTableColumn<Report>[] = [
    {
      id: "date",
      header: t("reportsAdmin.date"),
      render: (r) => (
        <Typography sx={{ whiteSpace: "nowrap" }}>{formatDay(r.date, i18n.language)}</Typography>
      ),
    },
    {
      id: "patient",
      header: t("reportsAdmin.patient"),
      render: (r) => <Typography sx={{ fontWeight: 600 }}>{r.patient.fullName}</Typography>,
    },
    {
      id: "diagnosis",
      header: t("reportsAdmin.diagnosis"),
      render: (r) => (
        <Typography
          variant="body2"
          sx={{
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            maxWidth: 360,
          }}
        >
          <bdi>{r.diagnosis}</bdi>
        </Typography>
      ),
    },
    {
      id: "progress",
      header: t("reportsAdmin.progressLabel"),
      render: (r) => <ProgressChip progress={r.progress} />,
    },
    {
      id: "files",
      header: t("reportsAdmin.files.title"),
      // "None" in grey when there are no files, so the row on phones isn't left empty.
      render: (r) =>
        r.attachments.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {t("reportsAdmin.files.none")}
          </Typography>
        ) : (
          <Stack
            direction="row"
            spacing={0.5}
            sx={{ alignItems: "center", color: "text.secondary" }}
          >
            <Paperclip size={14} />
            <Typography variant="body2">{r.attachments.length}</Typography>
          </Stack>
        ),
    },
  ];

  return (
    <Box sx={{ maxWidth: 1100 }}>
      <PageHeader
        title={t("reportsAdmin.title")}
        subtitle={t("reportsAdmin.subtitle")}
        actions={
          <>
            <ExportMenu
              disabled={rangeWrong}
              onExport={(format) =>
                downloadReports(filter, format).catch(() =>
                  notify.error(t("reportsAdmin.errors.failed")),
                )
              }
            />
            {canEdit && (
              <Button
                variant="contained"
                startIcon={<Plus size={18} />}
                onClick={() => setAdding(true)}
              >
                {t("reportsAdmin.add")}
              </Button>
            )}
          </>
        }
      />

      {/* One column on phones, two from 600px (tablets), one row from 900px. */}
      <Box
        sx={{
          display: { xs: "grid", md: "flex" },
          flexWrap: "wrap",
          gridTemplateColumns: { sm: "1fr 1fr" },
          gap: 1.5,
          mb: 2,
          "& > .MuiButton-root": { justifySelf: "start" },
        }}
      >
        <TextField
          size="small"
          placeholder={t("reportsAdmin.search")}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          // Never narrower than its placeholder; the row wraps instead.
          sx={{ flex: 1, minWidth: { md: 180 } }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={18} />
                </InputAdornment>
              ),
            },
          }}
        />
        <TextField
          select
          size="small"
          label={t("reportsAdmin.progressLabel")}
          value={filter.progress}
          onChange={(e) => set({ progress: e.target.value as ReportProgress | "" })}
          sx={{ minWidth: 150 }}
        >
          <MenuItem value="">{t("reportsAdmin.allProgress")}</MenuItem>
          {(["improving", "stable", "worse"] as const).map((p) => (
            <MenuItem key={p} value={p}>
              {t(`reportsAdmin.progress.${p}`)}
            </MenuItem>
          ))}
        </TextField>
        <DateInput
          size="small"
          clearable
          label={t("reportsAdmin.from")}
          value={filter.from}
          onChange={(from) => set({ from })}
          max={filter.to || undefined}
          error={rangeWrong || undefined}
          sx={dateSx}
        />
        <DateInput
          size="small"
          clearable
          label={t("reportsAdmin.to")}
          value={filter.to}
          onChange={(to) => set({ to })}
          min={filter.from || undefined}
          error={rangeWrong || undefined}
          helperText={rangeWrong ? t("reportsAdmin.rangeError") : undefined}
          sx={dateSx}
        />
        {filtered && <ClearFiltersButton onClick={clearFilters} />}
      </Box>

      {reports.isError ? (
        <ErrorState
          title={t("reportsAdmin.errors.load")}
          retryLabel={t("reportsAdmin.retry")}
          onRetry={() => void reports.refetch()}
        />
      ) : (
        <DataTable
          ariaLabel={t("reportsAdmin.title")}
          columns={columns}
          rows={reports.data?.data ?? []}
          getRowId={(r) => r.id}
          total={reports.data?.meta.total ?? 0}
          page={filter.page - 1}
          rowsPerPage={filter.limit}
          onPageChange={(p) => setFilter((f) => ({ ...f, page: p + 1 }))}
          onRowsPerPageChange={(n) => set({ limit: n })}
          onRowClick={(r) => navigate(`${pathname}/${r.id}`)}
          emptyState={
            reports.isPending ? (
              <LoadingState label={t("common.loading")} />
            ) : (
              // "No match" only makes sense after a search or filter.
              <EmptyState
                title={t(filtered ? "reportsAdmin.empty" : "reportsAdmin.none")}
                description={t(filtered ? "reportsAdmin.emptyHint" : "reportsAdmin.noneHint")}
                action={filtered && <ClearFiltersButton onClick={clearFilters} />}
              />
            )
          }
        />
      )}

      {adding && (
        <ReportDialog
          report={null}
          onClose={() => setAdding(false)}
          onSaved={(r) => {
            setAdding(false);
            notify.success(t("reportsAdmin.saved"));
            navigate(`${pathname}/${r.id}`);
          }}
        />
      )}
    </Box>
  );
};
