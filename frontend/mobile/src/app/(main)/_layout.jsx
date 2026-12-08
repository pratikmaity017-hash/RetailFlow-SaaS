import React from "react";
import { Redirect } from "expo-router";

import { useAuth } from "../../context/AuthContext";
import AppLoader from "../../components/ui/AppLoader";
import AppShell from "../../components/layout/AppShell";

export default function MainLayout() {
  const { status } = useAuth();

  if (status === "loading") {
    return <AppLoader message="Loading your account..." />;
  }

  if (status !== "authenticated") {
    return <Redirect href="/login" />;
  }

  return <AppShell />;
}
