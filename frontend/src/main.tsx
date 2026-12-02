import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/theme/fonts";
import "@/i18n";
import { AppProviders } from "@/app/AppProviders";
import { AppRouter } from "@/app/AppRouter";

// A page file from an older version of the site is gone after a new one is published.
// Vite fires this event when such a file fails to load; reloading gets the new files.
// The time check stops a reload loop when the network itself is down.
window.addEventListener("vite:preloadError", (event) => {
  const last = Number(sessionStorage.getItem("preload-reload") ?? 0);
  if (Date.now() - last < 10_000) return;
  event.preventDefault();
  sessionStorage.setItem("preload-reload", String(Date.now()));
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppProviders>
      <AppRouter />
    </AppProviders>
  </StrictMode>,
);
