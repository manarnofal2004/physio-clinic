import { CalendarDays, ClipboardList, LayoutDashboard, Megaphone, Users } from "lucide-react";
import type { PanelNavItem } from "@/components/layout/panelNavItem";

// Each page needs its privilege; "/therapist" itself opens the first one allowed.
export const therapistNavItems: PanelNavItem[] = [
  {
    labelKey: "dashboard",
    path: "/therapist/dashboard",
    icon: <LayoutDashboard />,
    privilege: "dashboard.view",
  },
  {
    labelKey: "patients",
    path: "/therapist/patients",
    icon: <Users />,
    privilege: "patients.view",
  },
  {
    labelKey: "reports",
    path: "/therapist/reports",
    icon: <ClipboardList />,
    privilege: "reports.view",
  },
  {
    labelKey: "reservations",
    path: "/therapist/reservations",
    icon: <CalendarDays />,
    privilege: "reservations.view",
  },
  {
    labelKey: "banners",
    path: "/therapist/banners",
    icon: <Megaphone />,
    privilege: "banners.manage",
  },
];
