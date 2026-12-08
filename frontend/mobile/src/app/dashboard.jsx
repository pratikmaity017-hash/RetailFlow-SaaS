import React from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { Redirect } from "expo-router";

import { useAuth } from "../context/AuthContext";
import DashboardScreen from "../features/dashboard/screens/DashboardScreen";
import EmailVerificationNotice from "../components/auth/EmailVerificationNotice";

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

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
          <EmailVerificationNotice />
        </View>

        <DashboardScreen />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: "#050B2E",
    justifyContent: "center",
    alignItems: "center",
  },
});
