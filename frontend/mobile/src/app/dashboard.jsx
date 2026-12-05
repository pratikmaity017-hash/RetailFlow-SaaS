import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Redirect } from "expo-router";

import { useAuth } from "../context/AuthContext";
import DashboardScreen from "../features/dashboard/screens/DashboardScreen";

export default function DashboardPage() {
  const { status } = useAuth();

  if (status === "loading") {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color="#8294FF" size="large" />
      </View>
    );
  }

  if (status !== "authenticated") {
    return <Redirect href="/login" />;
  }

  return <DashboardScreen />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: "#0B1020",
    justifyContent: "center",
    alignItems: "center",
  },
});
