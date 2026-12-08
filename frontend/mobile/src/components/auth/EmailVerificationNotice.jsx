import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useAuth } from "../../context/AuthContext";
import { getSession } from "../../services/authStorage";
import { sendEmailVerificationRequest } from "../../services/authService";

const C = {
  surface: "#101A40",
  border: "#66532D",
  white: "#FFFFFF",
  muted: "#D8CBA8",
  accent: "#FFC857",
  success: "#65D6A5",
  error: "#FF9BA5",
};

export default function EmailVerificationNotice() {
  const { user } = useAuth();

  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = setTimeout(() => {
      setCooldown((value) => Math.max(0, value - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [cooldown]);

  if (!user || user.emailVerifiedAt) {
    return null;
  }

  async function handleResend() {
    setMessage("");
    setError("");

    try {
      setLoading(true);

      const session = await getSession();

      if (!session?.accessToken) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const result = await sendEmailVerificationRequest(session.accessToken);

      setMessage(
        result.message ||
          "If your account has an unverified email address, a verification email will be sent.",
      );

      setCooldown(60);
    } catch (err) {
      setError(err.message || "Unable to send verification email.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Verify your email address</Text>

      <Text style={styles.description}>
        Your email address has not been verified yet. Please check your inbox
        and verify your RetailFlow account.
      </Text>

      {!!message && <Text style={styles.success}>{message}</Text>}

      {!!error && <Text style={styles.error}>{error}</Text>}

      <TouchableOpacity
        style={[styles.button, (loading || cooldown > 0) && { opacity: 0.6 }]}
        onPress={handleResend}
        disabled={loading || cooldown > 0}
      >
        {loading ? (
          <ActivityIndicator color="#17213D" />
        ) : (
          <Text style={styles.buttonText}>
            {cooldown > 0
              ? `Resend available in ${cooldown}s`
              : "Resend verification email"}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 15,
    padding: 16,
    marginBottom: 18,
  },
  title: {
    color: C.accent,
    fontSize: 15,
    fontWeight: "800",
  },
  description: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 8,
  },
  success: {
    color: C.success,
    fontSize: 12,
    marginTop: 10,
  },
  error: {
    color: C.error,
    fontSize: 12,
    marginTop: 10,
  },
  button: {
    height: 43,
    backgroundColor: C.accent,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 14,
  },
  buttonText: {
    color: "#17213D",
    fontSize: 12,
    fontWeight: "800",
  },
});
