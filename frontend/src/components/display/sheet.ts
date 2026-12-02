import type { Theme } from "@mui/material/styles";

// A neat sheet for content that stands on its own on the beige page (the login note,
// the gallery caption, the appointment card): warm cream with a hairline, the dialogs'
// round corners and a soft shadow that falls below it. Dark mode keeps the card colour.
export const sheet = {
  bgcolor: (theme: Theme) =>
    theme.palette.mode === "light" ? "#f6e7cd" : theme.palette.background.paper,
  border: 1,
  borderColor: "divider",
  borderRadius: "20px",
  boxShadow: "0 28px 50px -30px rgba(60, 50, 20, 0.45)",
} as const;
