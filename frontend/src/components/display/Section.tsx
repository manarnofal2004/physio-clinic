import type { ReactNode } from "react";
import { Box, Typography } from "@mui/material";

// A white card with a heading, used for profiles and reports.
export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <Box
    sx={{
      p: { xs: 2.5, md: 3.5 },
      borderRadius: 3,
      bgcolor: "background.paper",
      border: 1,
      borderColor: "divider",
    }}
  >
    <Typography variant="h6" component="h2" sx={{ mb: 2 }}>
      {title}
    </Typography>
    {children}
  </Box>
);
