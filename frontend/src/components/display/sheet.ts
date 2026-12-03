import type { Theme } from "@mui/material/styles";

// A neat sheet for content that stands on its own on the beige page (the login note,
// the gallery caption, the appointment card, today at the clinic): warm cream in a pale
// olive frame, like the mat around the gallery photo, with a thin line inside the frame,
// the dialogs' round corners and a soft shadow below. Dark mode keeps the card colour.
export const sheet = {
  bgcolor: (theme: Theme) =>
    theme.palette.mode === "light" ? "#f6e7cd" : theme.palette.background.paper,
  border: "6px solid",
  borderColor: "background.frame",
  outline: "1px solid",
  outlineColor: "divider",
  outlineOffset: "-7px",
  borderRadius: "20px",
  boxShadow: "0 28px 50px -30px rgba(60, 50, 20, 0.45)",
} as const;

// The see-through version for the booking card and the login note: the cream at 88%,
// with a light blur. Not lower: over the login photo the text would drop under 4.5:1.
export const glassSheet = {
  bgcolor: (theme: Theme) =>
    theme.palette.mode === "light" ? "rgba(246, 231, 205, 0.88)" : "rgba(27, 33, 23, 0.88)",
  backdropFilter: "blur(3px)",
} as const;
