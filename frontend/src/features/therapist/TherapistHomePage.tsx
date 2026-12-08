import { useTranslation } from "react-i18next";
import { Navigate } from "react-router-dom";
import { EmptyState } from "@/components/feedback/EmptyState";
import { useAuth } from "@/features/auth/useAuth";
import { therapistNavItems } from "./therapistNavItems";

// "/therapist" has no page of its own: it opens the first page this therapist may
// open. A therapist without any privilege sees a short note instead.
export const TherapistHomePage = () => {
  const { t } = useTranslation();
  const { user } = useAuth();

  const first = therapistNavItems.find(
    (item) => item.privilege && user?.privileges.includes(item.privilege),
  );
  if (first) return <Navigate to={first.path} replace />;

  return (
    <EmptyState
      title={t("therapist.welcome", { name: user?.fullName })}
      description={t("therapist.welcomeText")}
    />
  );
};
