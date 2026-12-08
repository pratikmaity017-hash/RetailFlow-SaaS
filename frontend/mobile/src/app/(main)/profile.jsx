import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "../../context/AuthContext";
import { useAppTheme } from "../../theme/ThemeProvider";

function getInitials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (!parts.length) return "U";

  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export default function ProfilePage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { user } = useAuth();
  const { colors, isDark } = useAppTheme();

  const name = user?.name || "RetailFlow User";
  const email = user?.email || "No email available";

  const styles = createStyles(colors, isDark);

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(insets.top, 16) + 12,
          },
        ]}
      >
        <View style={styles.headingRow}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={styles.backButton}
          >
            <Text style={styles.backIcon}>‹</Text>
          </Pressable>

          <View style={styles.headingText}>
            <Text style={styles.eyebrow}>YOUR ACCOUNT</Text>
            <Text style={styles.title}>My Profile</Text>
            <Text style={styles.subtitle}>
              Your personal account information.
            </Text>
          </View>
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroGlow} />

          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(name)}</Text>
          </View>

          <Text style={styles.name} numberOfLines={2}>
            {name}
          </Text>

          <Text style={styles.email} numberOfLines={2}>
            {email}
          </Text>

          <View style={styles.statusBadge}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>SIGNED IN</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Personal Information</Text>
          <Text style={styles.sectionSubtitle}>
            Account details from your RetailFlow session
          </Text>
        </View>

        <View style={styles.infoCard}>
          <InfoRow label="Full Name" value={name} icon="◉" styles={styles} />

          <View style={styles.divider} />

          <InfoRow
            label="Email Address"
            value={email}
            icon="✉"
            styles={styles}
          />

          <View style={styles.divider} />

          <InfoRow
            label="Account Status"
            value="Authenticated"
            icon="✓"
            styles={styles}
          />
        </View>

        <Pressable
          onPress={() => router.push("/settings")}
          style={({ pressed }) => [
            styles.settingsButton,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.settingsIcon}>
            <Text style={styles.settingsIconText}>⚙</Text>
          </View>

          <View style={styles.settingsContent}>
            <Text style={styles.settingsTitle}>Account Preferences</Text>
            <Text style={styles.settingsSubtitle}>
              Manage appearance and app settings
            </Text>
          </View>

          <Text style={styles.arrow}>›</Text>
        </Pressable>

        <Text style={styles.footer}>
          RetailFlow · Your business, beautifully managed.
        </Text>
      </ScrollView>
    </View>
  );
}

function InfoRow({ label, value, icon, styles }) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIcon}>
        <Text style={styles.infoIconText}>{icon}</Text>
      </View>

      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

function createStyles(colors, isDark) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      paddingHorizontal: 20,
      paddingBottom: 35,
    },
    headingRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 24,
    },
    backButton: {
      width: 43,
      height: 43,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.glassBorder,
      marginRight: 13,
    },
    backIcon: {
      color: colors.text,
      fontSize: 32,
      lineHeight: 36,
      marginTop: -4,
    },
    headingText: {
      flex: 1,
    },
    eyebrow: {
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1.8,
      color: colors.primary,
      marginBottom: 4,
    },
    title: {
      fontSize: 27,
      fontWeight: "900",
      letterSpacing: -0.7,
      color: colors.text,
    },
    subtitle: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 4,
    },
    heroCard: {
      alignItems: "center",
      paddingVertical: 27,
      paddingHorizontal: 18,
      borderRadius: 27,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.glassBorder,
      overflow: "hidden",
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 9 },
      shadowOpacity: isDark ? 0.2 : 0.08,
      shadowRadius: 18,
      elevation: 4,
    },
    heroGlow: {
      position: "absolute",
      width: 180,
      height: 180,
      borderRadius: 90,
      top: -115,
      backgroundColor: colors.glow,
    },
    avatar: {
      width: 86,
      height: 86,
      borderRadius: 29,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primary,
      borderWidth: 5,
      borderColor: colors.primarySoft,
    },
    avatarText: {
      fontSize: 29,
      fontWeight: "900",
      color: colors.white,
    },
    name: {
      fontSize: 21,
      fontWeight: "900",
      color: colors.text,
      marginTop: 17,
      textAlign: "center",
    },
    email: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 6,
      textAlign: "center",
    },
    statusBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      marginTop: 15,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 20,
      backgroundColor: colors.primarySoft,
    },
    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.success,
    },
    statusText: {
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1,
      color: colors.primary,
    },
    sectionHeader: {
      marginTop: 27,
      marginBottom: 13,
    },
    sectionTitle: {
      fontSize: 17,
      fontWeight: "900",
      color: colors.text,
    },
    sectionSubtitle: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 5,
    },
    infoCard: {
      paddingHorizontal: 15,
      borderRadius: 23,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.glassBorder,
    },
    infoRow: {
      minHeight: 75,
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
    },
    infoIcon: {
      width: 40,
      height: 40,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primarySoft,
    },
    infoIconText: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.primary,
    },
    infoContent: {
      flex: 1,
      marginLeft: 12,
    },
    infoLabel: {
      fontSize: 10,
      fontWeight: "700",
      color: colors.textSecondary,
    },
    infoValue: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.text,
      marginTop: 5,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
    },
    settingsButton: {
      minHeight: 78,
      flexDirection: "row",
      alignItems: "center",
      padding: 15,
      marginTop: 18,
      borderRadius: 21,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.glassBorder,
    },
    pressed: {
      opacity: 0.75,
      transform: [{ scale: 0.985 }],
    },
    settingsIcon: {
      width: 44,
      height: 44,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primarySoft,
    },
    settingsIconText: {
      fontSize: 22,
      color: colors.primary,
    },
    settingsContent: {
      flex: 1,
      marginLeft: 12,
    },
    settingsTitle: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.text,
    },
    settingsSubtitle: {
      fontSize: 10,
      color: colors.textSecondary,
      marginTop: 5,
    },
    arrow: {
      fontSize: 25,
      color: colors.textMuted,
    },
    footer: {
      textAlign: "center",
      fontSize: 10,
      color: colors.textMuted,
      marginTop: 27,
    },
  });
}
