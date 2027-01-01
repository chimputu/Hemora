import React from "react";
import { useAuth } from "@/lib/auth-client";
import { LoadingView } from "@/components/ui";
import { DonorDashboard } from "@/components/dashboards/DonorDashboard";
import { ClinicalDashboard } from "@/components/dashboards/ClinicalDashboard";
import { ManagerDashboard } from "@/components/dashboards/ManagerDashboard";

export default function HomeIndexScreen() {
  const { user, isLoading } = useAuth();

  if (isLoading || !user) {
    return <LoadingView label="Loading..." />;
  }

  switch (user.role) {
    case "ADMIN":
    case "MANAGER":
      return <ManagerDashboard />;
    case "DOCTOR":
    case "NURSE":
      return <ClinicalDashboard />;
    case "DONOR":
      return <DonorDashboard />;
    default:
      return <LoadingView label="Verifying account role..." />;
  }
}
