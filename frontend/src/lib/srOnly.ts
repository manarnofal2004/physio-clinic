// Hidden from the eye but still read by screen readers. Sizes are written in px: in
// MUI's sx a bare 1 means 100%, which made hidden text stretch the page.
export const srOnly = {
  position: "absolute",
  width: "1px",
  height: "1px",
  p: 0,
  m: "-1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
} as const;
