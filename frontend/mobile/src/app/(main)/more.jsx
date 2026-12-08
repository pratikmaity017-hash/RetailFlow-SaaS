import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppTheme } from "../../theme/ThemeProvider";

export default function MorePage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { colors, isDark, themeMode } = useAppTheme();
  const styles = createStyles(colors, isDark);

  const currentTheme =
    themeMode === "system"
      ? "System Default"
      : themeMode === "dark"
        ? "Dark Mode"
        : "Light Mode";

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top, 20) + 12 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>YOUR WORKSPACE</Text>
        <Text style={styles.title}>More</Text>
        <Text style={styles.subtitle}>
          Everything else you need to manage your business.
        </Text>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Preferences</Text>
        </View>

        <Pressable
          onPress={() => router.push("/settings")}
          accessibilityRole="button"
          accessibilityLabel="Open appearance settings"
          style={({ pressed }) => [
            styles.settingsCard,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.iconBox}>
            <Text style={styles.icon}>◈</Text>
          </View>

          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>Appearance & Theme</Text>
            <Text style={styles.cardDescription}>
              Customize your app experience
            </Text>
            <Text style={styles.currentTheme}>Current: {currentTheme}</Text>
          </View>

          <Text style={styles.arrow}>›</Text>
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Business Tools</Text>
        </View>

        <View style={styles.comingCard}>
          <Text style={styles.comingTitle}>More tools are coming</Text>
          <Text style={styles.comingDescription}>
            Customers, suppliers, purchases, team management and reports will be
            available here.
          </Text>
        </View>

        <Text style={styles.footer}>
          RetailFlow · Built for better business management
        </Text>
      </ScrollView>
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
    eyebrow: {
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 2,
      color: colors.primary,
      marginBottom: 8,
    },
    title: {
      fontSize: 31,
      fontWeight: "900",
      letterSpacing: -0.8,
      color: colors.text,
    },
    subtitle: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.textSecondary,
      marginTop: 6,
    },
    sectionHeader: {
      marginTop: 30,
      marginBottom: 13,
    },
    sectionTitle: {
      fontSize: 17,
      fontWeight: "800",
      color: colors.text,
    },
    settingsCard: {
      minHeight: 105,
      padding: 16,
      borderRadius: 23,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.glassBorder,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 7 },
      shadowOpacity: isDark ? 0.18 : 0.07,
      shadowRadius: 16,
      elevation: 3,
    },
    pressed: {
      opacity: 0.78,
      transform: [{ scale: 0.985 }],
    },
    iconBox: {
      width: 49,
      height: 49,
      borderRadius: 17,
      backgroundColor: colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    icon: {
      fontSize: 27,
      color: colors.primary,
    },
    cardContent: {
      flex: 1,
      marginLeft: 13,
    },
    cardTitle: {
      fontSize: 14,
      fontWeight: "800",
      color: colors.text,
    },
    cardDescription: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 4,
    },
    currentTheme: {
      fontSize: 10,
      fontWeight: "700",
      color: colors.primary,
      marginTop: 7,
    },
    arrow: {
      fontSize: 29,
      color: colors.textSecondary,
      marginLeft: 8,
    },
    comingCard: {
      padding: 19,
      borderRadius: 22,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.glassBorder,
    },
    comingTitle: {
      fontSize: 14,
      fontWeight: "800",
      color: colors.text,
    },
    comingDescription: {
      fontSize: 12,
      lineHeight: 19,
      color: colors.textSecondary,
      marginTop: 8,
    },
    footer: {
      textAlign: "center",
      fontSize: 10,
      color: colors.textMuted,
      marginTop: 30,
    },
  });
}
