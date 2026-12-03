import { Box, Typography } from "@mui/material";

// A labelled block of text, keeping the line breaks it was written with.
export const Part = ({ label, text }: { label: string; text: string }) => (
  <Box>
    <Typography variant="body2" sx={{ color: "warning.dark", fontWeight: 700, mb: 0.5 }}>
      {label}
    </Typography>
    <Typography sx={{ whiteSpace: "pre-wrap", lineHeight: 1.75 }}>
      {/* bdi: English text keeps its full stop at the end on an Arabic page, and the reverse. */}
      <bdi>{text}</bdi>
    </Typography>
  </Box>
);
