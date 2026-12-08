import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../../theme/ThemeProvider";

export default function ModulePlaceholder({ title, subtitle, description }) {
  const { colors, isDark } = useAppTheme();

  const styles = createStyles(colors, isDark);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.eyebrowRow}>
        <View style={styles.statusDot} />
        <Text style={styles.eyebrow}>RETAILFLOW WORKSPACE</Text>
      </View>

      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>

      <View style={styles.heroCard}>
        <View style={styles.heroGlow} />

        <View style={styles.iconCircle}>
          <Text style={styles.iconText}>
            {title?.charAt(0)?.toUpperCase() || "R"}
          </Text>
        </View>

        <Text style={styles.cardTitle}>Your {title} workspace</Text>
        <Text style={styles.description}>{description}</Text>

        <View style={styles.divider} />

        <View style={styles.footerRow}>
          <View>
            <Text style={styles.footerLabel}>MODULE STATUS</Text>
            <Text style={styles.footerValue}>In development</Text>
          </View>

          <View style={styles.statusPill}>
            <View style={styles.statusPillDot} />
            <Text style={styles.statusText}>Coming soon</Text>
          </View>
        </View>
      </View>

      <Text style={styles.note}>
        Your organization data and permissions will be connected when this
        module is implemented.
      </Text>
    </ScrollView>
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
      paddingTop: 28,
      paddingBottom: 32,
    },
    eyebrowRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 14,
      gap: 8,
    },
    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 10,
      backgroundColor: colors.accent || colors.primary,
    },
    eyebrow: {
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.6,
      color: colors.textSecondary,
    },
    title: {
      fontSize: 30,
      fontWeight: "800",
      color: colors.textPrimary || colors.text,
      letterSpacing: -0.7,
    },
    subtitle: {
      fontSize: 14,
      lineHeight: 22,
      color: colors.textSecondary,
      marginTop: 8,
    },
    heroCard: {
      position: "relative",
      overflow: "hidden",
      marginTop: 30,
      padding: 22,
      borderRadius: 26,
      backgroundColor: colors.glassSurface || colors.surface,
      borderWidth: 1,
      borderColor: colors.glassBorder || colors.border,
      shadowColor: colors.shadow || colors.primary,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: isDark ? 0.22 : 0.07,
      shadowRadius: 20,
      elevation: 4,
    },
    heroGlow: {
      position: "absolute",
      width: 170,
      height: 170,
      borderRadius: 100,
      top: -95,
      right: -65,
      backgroundColor: colors.primarySoft || colors.border,
      opacity: isDark ? 0.5 : 0.65,
    },
    iconCircle: {
      width: 58,
      height: 58,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primarySoft || colors.surface,
      borderWidth: 1,
      borderColor: colors.glassBorder || colors.border,
      marginBottom: 22,
    },
    iconText: {
      fontSize: 25,
      fontWeight: "800",
      color: colors.primary,
    },
    cardTitle: {
      fontSize: 19,
      fontWeight: "800",
      color: colors.textPrimary || colors.text,
      marginBottom: 9,
    },
    description: {
      fontSize: 13,
      lineHeight: 21,
      color: colors.textSecondary,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 20,
    },
    footerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: 12,
    },
    footerLabel: {
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 1.2,
      color: colors.textSecondary,
    },
    footerValue: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textPrimary || colors.text,
      marginTop: 5,
    },
    statusPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 11,
      paddingVertical: 8,
      borderRadius: 30,
      backgroundColor: colors.primarySoft || colors.surface,
      borderWidth: 1,
      borderColor: colors.glassBorder || colors.border,
    },
    statusPillDot: {
      width: 6,
      height: 6,
      borderRadius: 5,
      backgroundColor: colors.primary,
    },
    statusText: {
      fontSize: 10,
      fontWeight: "700",
      color: colors.primary,
    },
    note: {
      fontSize: 11,
      lineHeight: 18,
      color: colors.textSecondary,
      marginTop: 18,
      paddingHorizontal: 3,
    },
  });
}
