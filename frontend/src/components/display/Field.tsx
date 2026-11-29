import type { ReactNode } from "react";
import { Box, Typography } from "@mui/material";

// One item of a profile: a small label above its value. "wide" takes the full row.
export const Field = ({
  label,
  wide,
  children,
}: {
  label: string;
  wide?: boolean;
  children: ReactNode;
}) => (
  <Box sx={wide ? { gridColumn: "1 / -1" } : undefined}>
    <Typography variant="body2" color="text.secondary" sx={{ mb: 0.25 }}>
      {label}
    </Typography>
    <Typography component="div" sx={{ fontWeight: 500, whiteSpace: "pre-wrap" }}>
      {children}
    </Typography>
  </Box>
);
