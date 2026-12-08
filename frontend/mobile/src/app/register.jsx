import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as SecureStore from "expo-secure-store";

import { registerRequest } from "../services/authService";
import { useAuth } from "../context/AuthContext";
import RegistrationSuccessModal from "../components/auth/RegistrationSuccessModal";

const C = {
  background: "#050B2E",
  surface: "#101A40",
  input: "#17234D",
  border: "#293968",
  primary: "#3978FF",
  cyan: "#00D9FF",
  white: "#FFFFFF",
  muted: "#A3B2D4",
  subtle: "#7182AD",
  error: "#FF9BA5",
};

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
  maxLength,
  rightAction,
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      <View style={styles.inputContainer}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={C.subtle}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize || "none"}
          autoCorrect={false}
          maxLength={maxLength}
          style={styles.input}
        />

        {rightAction}
      </View>
    </View>
  );
}

export default function RegisterPage() {
  const params = useLocalSearchParams();

  const invitationToken =
    typeof params.invitationToken === "string" ? params.invitationToken : "";
  const { loginWithGoogle } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [celebration, setCelebration] = useState(null);
  const [afterCelebration, setAfterCelebration] = useState(null);

  const handleCelebrationComplete = useCallback(() => {
    const destination = afterCelebration;

    setCelebration(null);
    setAfterCelebration(null);

    if (destination) {
      router.replace(destination);
    }
  }, [afterCelebration]);

  async function handleRegister() {
    setError("");

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password || !confirmPassword) {
      setError("Please fill in all required fields.");
      return;
    }

    if (cleanName.length < 2 || cleanName.length > 100) {
      setError("Name must contain 2 to 100 characters.");
      return;
    }

    if (cleanEmail.length > 254) {
      setError("Email cannot exceed 254 characters.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    const passwordBytes = encodeURIComponent(password).replace(
      /%[A-F\d]{2}/gi,
      "U",
    ).length;

    if (passwordBytes > 72) {
      setError("Password must not exceed 72 UTF-8 bytes.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      await registerRequest({
        name: cleanName,
        email: cleanEmail,
        password,
      });

      if (invitationToken) {
        await SecureStore.setItemAsync(
          "retailflow_pending_invitation_token",
          invitationToken,
        );
      }

      setAfterCelebration({
        pathname: "/login",
        params: {
          email: cleanEmail,
          message:
            "Account created successfully. Please verify your email and sign in.",
          ...(invitationToken ? { invitationToken } : {}),
        },
      });

      setCelebration({
        title: "Welcome to RetailFlow!",
        message:
          "Your account has been created successfully. Please verify your email to get started.",
      });
    } catch (err) {
      if (err.code === "EMAIL_ALREADY_REGISTERED") {
        setError(
          "An account with this email already exists. Please sign in or use a different email.",
        );
      } else {
        setError(err.message || "Unable to create your account.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignup() {
    setError("");
    setLoading(true);

    try {
      const user = await loginWithGoogle();

      if (user) {
        if (user.isNewUser === true) {
          setAfterCelebration("/dashboard");

          setCelebration({
            title: "Welcome to RetailFlow!",
            message:
              "Your new account is ready. Let's build something great together!",
          });
        } else {
          router.replace("/dashboard");
        }
      }
    } catch (err) {
      if (err.code === "GOOGLE_ACCOUNT_LINK_REQUIRED") {
        setError(
          "An account with this email already exists. Please sign in using your existing method first.",
        );
      } else {
        setError(err.message || "Google sign-up failed.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "padding"}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brand}>
            <View style={styles.brandRow}>
              <Image
                source={require("../../assets/icon.png")}
                style={styles.brandIcon}
                resizeMode="contain"
              />

              <View>
                <Text style={styles.brandText}>
                  Retail<Text style={{ color: C.cyan }}>Flow</Text>
                </Text>

                <Text style={styles.brandCaption}>BUSINESS MANAGEMENT</Text>
              </View>
            </View>
          </View>

          <View style={styles.hero}>
            <Text style={styles.eyebrow}>GET STARTED</Text>
            <Text style={styles.title}>
              Create your{"\n"}
              <Text style={{ color: C.cyan }}>account.</Text>
            </Text>
            <Text style={styles.subtitle}>
              Create your RetailFlow account and get started.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Create your account</Text>
            <Text style={styles.cardSubtitle}>
              Enter your details to continue
            </Text>

            <Field
              label="FULL NAME"
              value={name}
              onChangeText={setName}
              placeholder="Your full name"
              autoCapitalize="words"
              maxLength={100}
            />

            <Field
              label="EMAIL ADDRESS"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              maxLength={254}
            />

            <Field
              label="PASSWORD"
              value={password}
              onChangeText={setPassword}
              placeholder="At least 8 characters"
              secureTextEntry={!showPassword}
              maxLength={72}
              rightAction={
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.toggle}
                >
                  <Text style={styles.toggleText}>
                    {showPassword ? "HIDE" : "SHOW"}
                  </Text>
                </TouchableOpacity>
              }
            />

            <Field
              label="CONFIRM PASSWORD"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Enter your password again"
              secureTextEntry={!showConfirmPassword}
              maxLength={72}
              rightAction={
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={styles.toggle}
                >
                  <Text style={styles.toggleText}>
                    {showConfirmPassword ? "HIDE" : "SHOW"}
                  </Text>
                </TouchableOpacity>
              }
            />

            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.primaryButton, loading && { opacity: 0.6 }]}
              onPress={handleRegister}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={C.white} />
              ) : (
                <Text style={styles.primaryButtonText}>Create account →</Text>
              )}
            </TouchableOpacity>

            <View style={styles.divider}>
              <View style={styles.line} />
              <Text style={styles.dividerText}>OR CONTINUE WITH GOOGLE</Text>
              <View style={styles.line} />
            </View>

            <TouchableOpacity
              style={[
                styles.googleButton,
                loading && styles.googleButtonDisabled,
              ]}
              onPress={handleGoogleSignup}
              disabled={loading}
              activeOpacity={0.75}
            >
              {loading ? (
                <ActivityIndicator color="#202124" />
              ) : (
                <View style={styles.googleButtonContent}>
                  <Image
                    source={require("../../assets/google-logo.png")}
                    style={styles.googleLogo}
                    resizeMode="contain"
                  />

                  <Text style={styles.googleText}>Continue with Google</Text>
                </View>
              )}
            </TouchableOpacity>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Already have an account?</Text>
              <TouchableOpacity
                onPress={() => router.replace("/login")}
                disabled={loading}
              >
                <Text style={styles.footerLink}> Sign in</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <RegistrationSuccessModal
        visible={!!celebration}
        title={celebration?.title}
        message={celebration?.message}
        onComplete={handleCelebrationComplete}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: C.background,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 23,
    paddingTop: 22,
    paddingBottom: 30,
  },
  brand: {
    marginBottom: 30,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },

  brandIcon: {
    width: 48,
    height: 48,
    borderRadius: 13,
  },
  brandText: {
    color: C.white,
    fontSize: 25,
    fontWeight: "900",
  },
  brandCaption: {
    color: C.subtle,
    fontSize: 9,
    letterSpacing: 2,
    marginTop: 4,
  },
  hero: {
    marginBottom: 25,
  },
  eyebrow: {
    color: C.cyan,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 2,
    marginBottom: 12,
  },
  title: {
    color: C.white,
    fontSize: 38,
    fontWeight: "900",
    lineHeight: 43,
  },
  subtitle: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 21,
    marginTop: 10,
  },
  card: {
    backgroundColor: C.surface,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: 22,
    padding: 19,
  },
  cardTitle: {
    color: C.white,
    fontSize: 22,
    fontWeight: "800",
  },
  cardSubtitle: {
    color: C.muted,
    fontSize: 12,
    marginTop: 6,
    marginBottom: 8,
  },
  field: {
    marginTop: 17,
  },
  label: {
    color: "#B9C8E8",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
    marginBottom: 9,
  },
  inputContainer: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.input,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 13,
  },
  input: {
    flex: 1,
    minHeight: 52,
    color: C.white,
    fontSize: 14,
  },
  toggle: {
    padding: 8,
  },
  toggleText: {
    color: C.cyan,
    fontSize: 10,
    fontWeight: "900",
  },
  errorBox: {
    marginTop: 17,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#3A202F",
    borderWidth: 1,
    borderColor: "#743849",
  },
  errorText: {
    color: C.error,
    fontSize: 12,
    lineHeight: 18,
  },
  primaryButton: {
    height: 54,
    backgroundColor: C.primary,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 25,
  },
  primaryButtonText: {
    color: C.white,
    fontSize: 14,
    fontWeight: "800",
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 24,
    marginBottom: 15,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: C.border,
  },
  dividerText: {
    color: C.subtle,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  googleButton: {
    height: 56,
    width: "100%",
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DADCE0",
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },

  googleButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  googleButtonDisabled: {
    opacity: 0.65,
  },

  googleLogo: {
    width: 21,
    height: 21,
  },

  googleText: {
    color: "#202124",
    fontSize: 14,
    fontWeight: "600",
    letterSpacing: 0.1,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 24,
  },
  footerText: {
    color: C.muted,
    fontSize: 12,
  },
  footerLink: {
    color: C.cyan,
    fontSize: 12,
    fontWeight: "800",
  },
});
