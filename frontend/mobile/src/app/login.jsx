import React, { useState } from "react";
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
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { useLocalSearchParams } from "expo-router";

const COLORS = {
  background: "#050B2E",
  surface: "#101A40",
  surfaceLight: "#17234D",
  border: "#293968",
  primary: "#3978FF",
  cyan: "#00D9FF",
  white: "#FFFFFF",
  muted: "#A3B2D4",
  subtle: "#7182AD",
  error: "#FF9BA5",
};

export default function LoginPage() {
  const { login, loginWithGoogle, status } = useAuth();

  const params = useLocalSearchParams();

  const [email, setEmail] = useState(
    typeof params.email === "string" ? params.email : "",
  );
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (status === "loading") {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={COLORS.cyan} size="large" />
      </View>
    );
  }

  if (status === "authenticated") {
    return <Redirect href="/dashboard" />;
  }

  async function handleLogin() {
    setError("");

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      setError("Enter your email and password.");
      return;
    }

    setSubmitting(true);

    try {
      await login(cleanEmail, password);
      router.replace("/dashboard");
    } catch (err) {
      setError(err.message || "Unable to sign in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    setError("");
    setSubmitting(true);

    try {
      const user = await loginWithGoogle();

      if (user) {
        router.replace("/dashboard");
      }
    } catch (err) {
      setError(err.message || "Google sign-in failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={
            Platform.OS === "ios" ? "interactive" : "on-drag"
          }
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topSection}>
            <View style={styles.brandRow}>
              <Image
                source={require("../../assets/icon.png")}
                style={styles.brandIcon}
                resizeMode="contain"
              />

              <View>
                <Text style={styles.brandName}>
                  Retail<Text style={styles.brandAccent}>Flow</Text>
                </Text>
                <Text style={styles.brandCaption}>BUSINESS MANAGEMENT</Text>
              </View>
            </View>

            <View style={styles.hero}>
              <View style={styles.eyebrow}>
                <View style={styles.eyebrowDot} />
                <Text style={styles.eyebrowText}>
                  YOUR BUSINESS, IN CONTROL
                </Text>
              </View>

              <Text style={styles.heroTitle}>
                Welcome{"\n"}
                <Text style={styles.heroAccent}>back.</Text>
              </Text>

              <Text style={styles.heroSubtitle}>
                Sign in to manage your business, track performance and keep
                everything moving.
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeading}>
              <Text style={styles.cardTitle}>Sign in</Text>
              <Text style={styles.cardSubtitle}>
                Access your RetailFlow workspace
              </Text>
            </View>

            <View style={styles.form}>
              <Text style={styles.label}>EMAIL ADDRESS</Text>

              <View style={styles.inputContainer}>
                <Text style={styles.inputIcon}>✉</Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={COLORS.subtle}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  style={styles.input}
                  editable={!submitting}
                  returnKeyType="next"
                />
              </View>

              <Text style={styles.label}>PASSWORD</Text>

              <View style={styles.inputContainer}>
                <Text style={styles.inputIcon}>●</Text>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter your password"
                  placeholderTextColor={COLORS.subtle}
                  secureTextEntry={!showPassword}
                  autoComplete="current-password"
                  textContentType="password"
                  autoCapitalize="none"
                  style={styles.input}
                  editable={!submitting}
                  returnKeyType="go"
                  onSubmitEditing={handleLogin}
                />

                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  disabled={submitting}
                  style={styles.passwordToggle}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? "Hide password" : "Show password"
                  }
                >
                  <Text style={styles.passwordToggleText}>
                    {showPassword ? "HIDE" : "SHOW"}
                  </Text>
                </TouchableOpacity>
              </View>

              {!!error && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorIcon}>!</Text>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              {/* Email Login */}
              <TouchableOpacity
                style={[styles.button, submitting && styles.buttonDisabled]}
                onPress={handleLogin}
                disabled={submitting}
                activeOpacity={0.85}
              >
                {submitting ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <View style={styles.buttonContent}>
                    <Text style={styles.buttonText}>Continue to workspace</Text>
                    <Text style={styles.buttonArrow}>→</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Google Divider */}
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>OR CONTINUE WITH GOOGLE</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* Google Sign-In */}
              <TouchableOpacity
                style={[
                  styles.googleButton,
                  submitting && styles.buttonDisabled,
                ]}
                onPress={handleGoogleLogin}
                disabled={submitting}
                activeOpacity={0.85}
              >
                {submitting ? (
                  <ActivityIndicator color="#18233F" />
                ) : (
                  <View style={styles.googleButtonContent}>
                    <Image
                      source={require("../../assets/google-logo.png")}
                      style={styles.googleLogo}
                      resizeMode="contain"
                    />
                    <Text style={styles.googleButtonText}>
                      Continue with Google
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => router.push("/register")}
                style={{ alignItems: "center", marginTop: 22 }}
              >
                <Text style={{ color: COLORS.muted, fontSize: 12 }}>
                  Don't have an account?
                  <Text style={{ color: COLORS.cyan, fontWeight: "800" }}>
                    {" "}
                    Create an account
                  </Text>
                </Text>
              </TouchableOpacity>

              <View style={styles.securityRow}>
                <View style={styles.securityDot} />
                <Text style={styles.securityText}>
                  Secure authentication · Protected session
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerBrand}>RETAILFLOW</Text>
            <Text style={styles.footerText}>
              Built for businesses that want to grow.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  keyboard: {
    flex: 1,
  },
  loading: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 23,
    paddingTop: 22,
    paddingBottom: 25,
    justifyContent: "flex-start",
  },
  topSection: {
    marginBottom: 27,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 34,
  },
  brandIcon: {
    width: 48,
    height: 48,
    borderRadius: 13,
  },
  brandName: {
    color: COLORS.white,
    fontSize: 23,
    fontWeight: "900",
    letterSpacing: -0.6,
  },
  brandAccent: {
    color: COLORS.cyan,
  },
  brandCaption: {
    color: COLORS.subtle,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.8,
    marginTop: 3,
  },
  hero: {
    paddingLeft: 2,
  },
  eyebrow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  eyebrowDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.cyan,
  },
  eyebrowText: {
    color: COLORS.cyan,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.7,
  },
  heroTitle: {
    color: COLORS.white,
    fontSize: 43,
    fontWeight: "900",
    lineHeight: 48,
    letterSpacing: -1.7,
  },
  heroAccent: {
    color: COLORS.cyan,
  },
  heroSubtitle: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 21,
    marginTop: 11,
    maxWidth: 310,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 23,
    paddingHorizontal: 19,
    paddingVertical: 23,
  },
  cardHeading: {
    marginBottom: 23,
  },
  cardTitle: {
    color: COLORS.white,
    fontSize: 23,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  cardSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 6,
  },
  form: {
    width: "100%",
  },
  label: {
    color: "#B9C8E8",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 10,
    marginTop: 18,
  },
  inputContainer: {
    height: 55,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceLight,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    paddingHorizontal: 14,
  },
  inputIcon: {
    width: 24,
    color: COLORS.cyan,
    fontSize: 15,
    fontWeight: "700",
  },
  input: {
    flex: 1,
    height: "100%",
    color: COLORS.white,
    fontSize: 14,
    paddingHorizontal: 5,
  },
  passwordToggle: {
    padding: 8,
  },
  passwordToggleText: {
    color: COLORS.cyan,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#3A202F",
    borderColor: "#743849",
    borderWidth: 1,
    borderRadius: 11,
    padding: 12,
    marginTop: 17,
    gap: 9,
  },
  errorIcon: {
    color: COLORS.error,
    fontSize: 15,
    fontWeight: "900",
  },
  errorText: {
    flex: 1,
    color: COLORS.error,
    fontSize: 12,
    lineHeight: 18,
  },
  button: {
    height: 55,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 25,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 5,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  buttonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
  },
  buttonArrow: {
    color: COLORS.white,
    fontSize: 21,
    fontWeight: "700",
  },
  securityRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    gap: 7,
  },
  securityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#35D6A0",
  },
  securityText: {
    color: COLORS.subtle,
    fontSize: 10,
  },
  footer: {
    alignItems: "center",
    marginTop: 27,
  },
  footerBrand: {
    color: "#61739F",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 2.5,
  },
  footerText: {
    color: COLORS.subtle,
    fontSize: 10,
    marginTop: 6,
  },
  googleButton: {
    height: 55,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 4,
    borderWidth: 1,
    borderColor: "#DCE3EF",
  },
  googleButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  googleLogo: {
    width: 22,
    height: 22,
  },
  googleButtonText: {
    color: "#18233F",
    fontSize: 14,
    fontWeight: "800",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 23,
    marginBottom: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    color: COLORS.subtle,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
});
