import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { verifyEmailRequest } from "../services/authService";

const C = {
  background: "#050B2E",
  surface: "#101A40",
  border: "#293968",
  cyan: "#00D9FF",
  white: "#FFFFFF",
  muted: "#A3B2D4",
  error: "#FF9BA5",
};

export default function VerifyEmailPage() {
  const params = useLocalSearchParams();
  const token = typeof params.token === "string" ? params.token : "";

  const started = useRef(false);

  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState(
    "Please wait while we verify your email.",
  );

  useEffect(() => {
    if (started.current) return;

    started.current = true;

    async function verify() {
      if (!token) {
        setStatus("error");
        setMessage("Verification token is missing.");
        return;
      }

      try {
        const result = await verifyEmailRequest(token);

        setStatus("success");
        setMessage(
          result.message ||
            "Your email address has been verified successfully.",
        );
      } catch (error) {
        setStatus("error");
        setMessage(error.message || "Unable to verify your email address.");
      }
    }

    verify();
  }, [token]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.brand}>
            Retail<Text style={{ color: C.cyan }}>Flow</Text>
          </Text>

          {status === "loading" ? (
            <ActivityIndicator
              size="large"
              color={C.cyan}
              style={{ marginVertical: 30 }}
            />
          ) : (
            <Text
              style={[styles.icon, status === "error" && { color: C.error }]}
            >
              {status === "success" ? "✓" : "!"}
            </Text>
          )}

          <Text style={styles.title}>
            {status === "loading"
              ? "Verifying your email"
              : status === "success"
                ? "Email verified!"
                : "Verification unsuccessful"}
          </Text>

          <Text style={styles.message}>{message}</Text>

          {status !== "loading" && (
            <TouchableOpacity
              style={styles.button}
              onPress={() => router.replace("/login")}
              activeOpacity={0.85}
            >
              <Text style={styles.buttonText}>Continue to Sign In →</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: C.background,
  },
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 23,
  },
  card: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 22,
    padding: 25,
    alignItems: "center",
  },
  brand: {
    color: C.white,
    fontSize: 24,
    fontWeight: "900",
    marginBottom: 25,
  },
  icon: {
    color: "#35D6A0",
    fontSize: 48,
    fontWeight: "900",
    marginVertical: 15,
  },
  title: {
    color: C.white,
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
  },
  message: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
    marginTop: 13,
  },
  button: {
    height: 53,
    width: "100%",
    backgroundColor: "#3978FF",
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 27,
  },
  buttonText: {
    color: C.white,
    fontSize: 14,
    fontWeight: "800",
  },
});
