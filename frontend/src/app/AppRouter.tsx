import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, RouterProvider, createBrowserRouter } from "react-router-dom";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { PanelLayout } from "@/components/layout/PanelLayout";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { adminNavItems } from "@/components/layout/adminNavItems";
import { LoginPage } from "@/features/auth/LoginPage";
import { PrivacyPage } from "@/features/privacy/PrivacyPage";
import { RequireAuth } from "@/features/auth/RequireAuth";
import { LandingPage } from "@/features/landing/LandingPage";
import { PageNotReady } from "@/features/therapist/PageNotReady";
import { TherapistHomePage } from "@/features/therapist/TherapistHomePage";
import { TherapistLayout } from "@/features/therapist/TherapistLayout";
import { therapistNavItems } from "@/features/therapist/therapistNavItems";
import { portalNavItems } from "@/features/portal/portalNavItems";
import { NotFoundPage } from "@/routes/NotFoundPage";

// The pages behind the login are split into their own files, downloaded only when
// someone opens them. So a visitor of the public site doesn't download the panels
// and the dashboard charts. `page(load, "Name")` gives the router a `lazy` function
// that loads the file and takes the component called Name from it.
const page =
  <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  async () => ({ Component: (await load())[name] });

const Dashboard = page(() => import("@/features/dashboard/DashboardPage"), "DashboardPage");
const Users = page(() => import("@/features/users/UsersPage"), "UsersPage");
const Therapists = page(() => import("@/features/therapists/TherapistsPage"), "TherapistsPage");
const Patients = page(() => import("@/features/patients/PatientsPage"), "PatientsPage");
const PatientDetails = page(
  () => import("@/features/patients/PatientDetailsPage"),
  "PatientDetailsPage",
);
const Reports = page(() => import("@/features/reports/ReportsPage"), "ReportsPage");
const ReportDetails = page(
  () => import("@/features/reports/ReportDetailsPage"),
  "ReportDetailsPage",
);
const Reservations = page(
  () => import("@/features/reservations/ReservationsPage"),
  "ReservationsPage",
);
const Banners = page(() => import("@/features/banners/BannersPage"), "BannersPage");
const MyProfile = page(() => import("@/features/portal/MyProfilePage"), "MyProfilePage");
const MyReports = page(() => import("@/features/portal/MyReportsPage"), "MyReportsPage");
const MyReportDetails = page(
  () => import("@/features/portal/MyReportDetailsPage"),
  "MyReportDetailsPage",
);
const MyReservations = page(
  () => import("@/features/portal/MyReservationsPage"),
  "MyReservationsPage",
);

// Shown while a page's file downloads when the site is opened straight on it.
const PageLoading = () => {
  const { t } = useTranslation();
  return <LoadingState label={t("common.loading")} />;
};
const loading = <PageLoading />;

// Shown when a page's file can't be downloaded: a bad connection, or a new version
// of the site was published while this tab was open (the old files are gone). A
// reload gets the current files. Without it React Router shows its own English error.
const PageError = () => {
  const { t } = useTranslation();
  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <ErrorState
        title={t("common.pageError")}
        message={t("common.pageErrorHint")}
        retryLabel={t("common.reload")}
        onRetry={() => window.location.reload()}
      />
    </Box>
  );
};
const pageError = <PageError />;

// Therapist pages that are built; the rest show "not ready yet".
const readyPages: Record<string, typeof Dashboard> = {
  "/therapist/dashboard": Dashboard,
  "/therapist/reports": Reports,
  "/therapist/patients": Patients,
  "/therapist/banners": Banners,
  "/therapist/reservations": Reservations,
};

// Admin pages that are built ("/admin" is the dashboard).
const builtAdminPages = [
  "/admin",
  "/admin/users",
  "/admin/therapists",
  "/admin/patients",
  "/admin/reports",
  "/admin/reservations",
  "/admin/banners",
];

const router = createBrowserRouter([
  {
    path: "/",
    element: <PublicLayout />,
    errorElement: pageError,
    children: [
      { index: true, element: <LandingPage /> },
      { path: "login", element: <LoginPage /> },
      { path: "privacy", element: <PrivacyPage /> },
    ],
  },
  {
    element: <RequireAuth roles={["admin"]} />,
    hydrateFallbackElement: loading,
    errorElement: pageError,
    children: [
      {
        path: "/admin",
        element: <PanelLayout navItems={adminNavItems} />,
        children: [
          // Managing accounts is for admins only, and this whole branch is admin-only.
          { path: "users", lazy: Users },
          { path: "therapists", lazy: Therapists },
          { path: "patients", lazy: Patients },
          { path: "patients/:id", lazy: PatientDetails },
          { path: "reports", lazy: Reports },
          { path: "reports/:id", lazy: ReportDetails },
          { path: "reservations", lazy: Reservations },
          // Pages in the menu that are not built yet say so, instead of "not found".
          { index: true, lazy: Dashboard },
          ...adminNavItems
            .filter((item) => !builtAdminPages.includes(item.path))
            .map((item) => ({ path: item.path, element: <PageNotReady /> })),
          {
            element: <RequireAuth privilege="banners.manage" />,
            children: [{ path: "banners", lazy: Banners }],
          },
        ],
      },
    ],
  },
  {
    element: <RequireAuth roles={["therapist"]} />,
    hydrateFallbackElement: loading,
    errorElement: pageError,
    children: [
      {
        path: "/therapist",
        element: <TherapistLayout />,
        children: [
          { index: true, element: <TherapistHomePage /> },
          // Each page checks its own privilege, so a typed URL cannot get around the menu.
          ...therapistNavItems
            .filter((item) => item.privilege)
            .map((item) => ({
              element: <RequireAuth privilege={item.privilege} />,
              children: [
                readyPages[item.path]
                  ? { path: item.path, lazy: readyPages[item.path] }
                  : { path: item.path, element: <PageNotReady /> },
                // A report opened from the therapist's reports list.
                ...(item.path === "/therapist/reports"
                  ? [{ path: "/therapist/reports/:id", lazy: ReportDetails }]
                  : []),
                // A patient opened from the therapist's patients list.
                ...(item.path === "/therapist/patients"
                  ? [{ path: "/therapist/patients/:id", lazy: PatientDetails }]
                  : []),
              ],
            })),
        ],
      },
    ],
  },
  {
    element: <RequireAuth roles={["patient"]} />,
    hydrateFallbackElement: loading,
    errorElement: pageError,
    children: [
      {
        path: "/portal",
        element: <PanelLayout navItems={portalNavItems} />,
        children: [
          // "/portal" alone opens the profile.
          { index: true, element: <Navigate to="profile" replace /> },
          { path: "profile", lazy: MyProfile },
          { path: "reports", lazy: MyReports },
          { path: "reports/:id", lazy: MyReportDetails },
          { path: "reservations", lazy: MyReservations },
        ],
      },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
