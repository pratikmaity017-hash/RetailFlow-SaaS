import React, { useEffect } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";

export default function DashboardPage() {
  const { user, status, logout } = useAuth();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status]);

  if (status === "loading") {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color="#8294FF" size="large" />
      </View>
    );
  }

  if (status === "unauthenticated") {
    return <Redirect href="/login" />;
  }

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.brand}>RetailFlow</Text>

        <View style={styles.card}>
          <Text style={styles.eyebrow}>AUTHENTICATION SUCCESSFUL</Text>
          <Text style={styles.title}>Welcome, {user?.name || "User"}</Text>
          <Text style={styles.email}>{user?.email}</Text>

          <View style={styles.status}>
            <View style={styles.dot} />
            <Text style={styles.statusText}>Connected to Core account</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.button}
          onPress={handleLogout}
          activeOpacity={0.85}
        >
          <Text style={styles.buttonText}>Sign out</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#0B1020",
  },
  loading: {
    flex: 1,
    backgroundColor: "#0B1020",
    justifyContent: "center",
    alignItems: "center",
  },
  container: {
    flex: 1,
    padding: 25,
    justifyContent: "center",
  },
  brand: {
    color: "#F4F6FC",
    fontSize: 25,
    fontWeight: "800",
    marginBottom: 35,
  },
  card: {
    backgroundColor: "#141C2E",
    borderRadius: 22,
    padding: 23,
    borderWidth: 1,
    borderColor: "#29344B",
  },
  eyebrow: {
    color: "#42D6A4",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  title: {
    color: "#F4F6FC",
    fontSize: 25,
    fontWeight: "800",
    marginTop: 18,
  },
  email: {
    color: "#9AA7BF",
    fontSize: 14,
    marginTop: 8,
  },
  status: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 25,
    gap: 9,
  },
  dot: {
    height: 8,
    width: 8,
    borderRadius: 4,
    backgroundColor: "#42D6A4",
  },
  statusText: {
    color: "#42D6A4",
    fontSize: 12,
    fontWeight: "700",
  },
  button: {
    backgroundColor: "#242F59",
    borderRadius: 14,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 25,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});
