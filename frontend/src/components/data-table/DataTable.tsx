import type { ReactNode } from "react";
import {
  Box,
  ButtonBase,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  Typography,
  useMediaQuery,
} from "@mui/material";
import type { Theme } from "@mui/material";
import { srOnly } from "@/lib/srOnly";

export type SortDirection = "asc" | "desc";

export interface DataTableColumn<T> {
  id: string;
  header: ReactNode;
  /** A name only screen readers hear, for a column with no visible header (the buttons). */
  srHeader?: string;
  render: (row: T) => ReactNode;
  sortable?: boolean;
  align?: "left" | "center" | "right";
  width?: number | string;
}

export interface DataTablePaginationLabels {
  rowsPerPage: string;
  displayedRows: (info: { from: number; to: number; count: number }) => string;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowId: (row: T) => string;
  /** Total number of rows on the server, not only the current page. */
  total: number;
  /** Zero-based page index. Convert at the call site if the API is one-based. */
  page: number;
  rowsPerPage: number;
  onPageChange: (page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  sortBy?: string;
  sortDirection?: SortDirection;
  onSortChange?: (sortBy: string, direction: SortDirection) => void;
  onRowClick?: (row: T) => void;
  rowsPerPageOptions?: number[];
  paginationLabels?: DataTablePaginationLabels;
  ariaLabel?: string;
  /** Shown inside the table when there are no rows. Pagination is hidden when total is 0. */
  emptyState?: ReactNode;
}
// Tablets: tighter cells, and the column of buttons stays in view while a wide table
// scrolls sideways under it.
const cellSx = { px: { xs: 1, lg: 2 } };
const buttonsCellSx = {
  ...cellSx,
  position: { xs: "sticky", lg: "static" },
  insetInlineEnd: 0,
  zIndex: 1,
};

export function DataTable<T>({
  columns,
  rows,
  getRowId,
  total,
  page,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
  sortBy,
  sortDirection = "asc",
  onSortChange,
  onRowClick,
  rowsPerPageOptions = [10, 25, 50],
  paginationLabels,
  ariaLabel,
  emptyState,
}: DataTableProps<T>) {
  const isPhone = useMediaQuery((theme: Theme) => theme.breakpoints.down("sm"));

  const handleSort = (columnId: string) => {
    if (!onSortChange) return;
    const isActive = sortBy === columnId;
    onSortChange(columnId, isActive && sortDirection === "asc" ? "desc" : "asc");
  };

  const pagination = !(total === 0 && emptyState) && (
    <TablePagination
      component="div"
      count={total}
      page={page}
      rowsPerPage={rowsPerPage}
      // No room for it on phones: it pushed the next-page arrow off the screen in Arabic.
      rowsPerPageOptions={isPhone ? [] : rowsPerPageOptions}
      onPageChange={(_, newPage) => onPageChange(newPage)}
      onRowsPerPageChange={(event) => onRowsPerPageChange(Number(event.target.value))}
      labelRowsPerPage={paginationLabels?.rowsPerPage}
      labelDisplayedRows={paginationLabels?.displayedRows}
    />
  );
  // A row opens on a click anywhere. The keyboard and screen readers need something they
  // can reach, so the first column's content is a button that does the same.
  const opener = (row: T, content: ReactNode) =>
    onRowClick ? (
      <ButtonBase
        component="div"
        disableRipple
        onClick={(event) => {
          event.stopPropagation(); // the row itself would open it a second time
          onRowClick(row);
        }}
        sx={{ justifyContent: "flex-start", textAlign: "start", borderRadius: 1 }}
      >
        {content}
      </ButtonBase>
    ) : (
      content
    );

  // On phones a wide table hides its last columns, so each row becomes a short
  // stack: the first column as its title, then "label  value" lines.
  if (isPhone) {
    const [first, ...rest] = columns;
    return (
      <Paper variant="outlined">
        {rows.length === 0 && emptyState}
        <Box role="list" aria-label={ariaLabel}>
          {rows.map((row) => (
            <Box
              key={getRowId(row)}
              role="listitem"
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              sx={{
                px: 2,
                py: 1.5,
                borderBottom: 1,
                borderColor: "divider",
                cursor: onRowClick ? "pointer" : undefined,
              }}
            >
              {first && (
                <Box sx={{ mb: 0.75, fontWeight: 600 }}>{opener(row, first.render(row))}</Box>
              )}
              {rest.map((column) => (
                <Stack
                  key={column.id}
                  direction="row"
                  spacing={2}
                  sx={{ justifyContent: "space-between", alignItems: "center", py: 0.4 }}
                >
                  {column.header ? (
                    <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>
                      {column.header}
                    </Typography>
                  ) : (
                    <span />
                  )}
                  <Box sx={{ minWidth: 0, textAlign: "end" }}>{column.render(row)}</Box>
                </Stack>
              ))}
            </Box>
          ))}
        </Box>
        {pagination}
      </Paper>
    );
  }

  return (
    <Paper variant="outlined">
      {/* relative: keeps the hidden screen-reader header inside the scroll area. */}
      <TableContainer sx={{ position: "relative" }}>
        <Table aria-label={ariaLabel}>
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableCell
                  key={column.id}
                  align={column.align}
                  sx={[
                    column.srHeader ? buttonsCellSx : cellSx,
                    { width: column.width, fontWeight: 600 },
                  ]}
                  sortDirection={sortBy === column.id ? sortDirection : false}
                >
                  {column.sortable && onSortChange ? (
                    <TableSortLabel
                      active={sortBy === column.id}
                      direction={sortBy === column.id ? sortDirection : "asc"}
                      onClick={() => handleSort(column.id)}
                    >
                      {column.header}
                    </TableSortLabel>
                  ) : (
                    column.header ||
                    (column.srHeader && (
                      <Box component="span" sx={srOnly}>
                        {column.srHeader}
                      </Box>
                    ))
                  )}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 && emptyState && (
              <TableRow>
                <TableCell colSpan={columns.length} sx={{ borderBottom: 0 }}>
                  {emptyState}
                </TableCell>
              </TableRow>
            )}
            {rows.map((row) => (
              <TableRow
                key={getRowId(row)}
                hover={Boolean(onRowClick)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                sx={onRowClick ? { cursor: "pointer" } : undefined}
              >
                {columns.map((column, i) => (
                  <TableCell
                    key={column.id}
                    align={column.align}
                    sx={
                      column.srHeader
                        ? [
                            buttonsCellSx,
                            { bgcolor: { xs: "background.paper", lg: "transparent" } },
                          ]
                        : cellSx
                    }
                  >
                    {i === 0 ? opener(row, column.render(row)) : column.render(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {pagination}
    </Paper>
  );
}
