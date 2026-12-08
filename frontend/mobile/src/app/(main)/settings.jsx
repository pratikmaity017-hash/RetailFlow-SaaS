import React from "react";
import { ScrollView, StyleSheet, Text, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import { useAppTheme } from "../../theme/ThemeProvider";

const THEME_OPTIONS = [
  {
    value: "light",
    title: "Light Mode",
    description: "A bright and elegant appearance",
    symbol: "☀",
  },
  {
    value: "dark",
    title: "Dark Mode",
    description: "A refined dark appearance",
    symbol: "☾",
  },
  {
    value: "system",
    title: "System Default",
    description: "Follow your device appearance",
    symbol: "◐",
  },
];

export default function SettingsPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { colors, themeMode, setThemeMode, isDark } = useAppTheme();

  const styles = createStyles(colors, isDark);

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top, 20) + 8 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={styles.backIcon}>‹</Text>
          </Pressable>

          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>PREFERENCES</Text>
            <Text style={styles.title}>Settings</Text>
            <Text style={styles.subtitle}>
              Personalize your RetailFlow experience.
            </Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          <Text style={styles.sectionDescription}>
            Choose how RetailFlow looks on your device.
          </Text>
        </View>

        <View style={styles.glassCard}>
          <View style={styles.cardHeading}>
            <View style={styles.headingIcon}>
              <Text style={styles.headingSymbol}>◈</Text>
            </View>

            <View style={styles.headingText}>
              <Text style={styles.cardTitle}>App Theme</Text>
              <Text style={styles.cardSubtitle}>
                Select your preferred appearance
              </Text>
            </View>
          </View>

          <View style={styles.options}>
            {THEME_OPTIONS.map((option) => {
              const selected = themeMode === option.value;

              return (
                <Pressable
                  key={option.value}
                  onPress={() => setThemeMode(option.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[styles.option, selected && styles.selectedOption]}
                >
                  <View
                    style={[
                      styles.optionIcon,
                      selected && styles.selectedOptionIcon,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionSymbol,
                        selected && styles.selectedOptionSymbol,
                      ]}
                    >
                      {option.symbol}
                    </Text>
                  </View>

                  <View style={styles.optionContent}>
                    <Text style={styles.optionTitle}>{option.title}</Text>
                    <Text style={styles.optionDescription}>
                      {option.description}
                    </Text>
                  </View>

                  <View
                    style={[styles.radio, selected && styles.selectedRadio]}
                  >
                    {selected ? <View style={styles.radioInner} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.previewCard}>
          <View style={styles.previewHeader}>
            <Text style={styles.previewTitle}>Live Preview</Text>
            <View style={styles.previewBadge}>
              <View style={styles.previewDot} />
              <Text style={styles.previewBadgeText}>
                {isDark ? "DARK" : "LIGHT"}
              </Text>
            </View>
          </View>

          <View style={styles.previewSurface}>
            <View style={styles.previewTopRow}>
              <View>
                <Text style={styles.previewLabel}>RETAILFLOW</Text>
                <Text style={styles.previewMainText}>Your business,</Text>
                <Text style={styles.previewMainText}>beautifully managed.</Text>
              </View>

              <View style={styles.previewLogo}>
                <Text style={styles.previewLogoText}>R</Text>
              </View>
            </View>

            <View style={styles.previewBottom}>
              <View>
                <Text style={styles.previewMetricLabel}>NET SALES</Text>
                <Text style={styles.previewMetric}>₹24,850</Text>
              </View>

              <Text style={styles.previewGrowth}>↗ 12.8%</Text>
            </View>
          </View>
        </View>

        <Text style={styles.footer}>
          RetailFlow · Your workspace, your style.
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
      paddingBottom: 36,
    },
    header: {
      flexDirection: "row",
      alignItems: "flex-start",
      marginBottom: 32,
    },
    backButton: {
      width: 42,
      height: 42,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.glassBorder,
      marginRight: 14,
    },
    backIcon: {
      fontSize: 32,
      lineHeight: 35,
      color: colors.text,
      marginTop: -4,
    },
    headerText: {
      flex: 1,
    },
    eyebrow: {
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 2,
      color: colors.primary,
      marginBottom: 5,
    },
    title: {
      fontSize: 30,
      fontWeight: "800",
      letterSpacing: -0.8,
      color: colors.text,
    },
    subtitle: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.textSecondary,
      marginTop: 5,
    },
    sectionHeader: {
      marginBottom: 15,
    },
    sectionTitle: {
      fontSize: 19,
      fontWeight: "800",
      color: colors.text,
    },
    sectionDescription: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 5,
      lineHeight: 18,
    },
    glassCard: {
      padding: 17,
      borderRadius: 25,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.glassBorder,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: isDark ? 0.18 : 0.08,
      shadowRadius: 18,
      elevation: 4,
    },
    cardHeading: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 19,
    },
    headingIcon: {
      width: 43,
      height: 43,
      borderRadius: 15,
      backgroundColor: colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    headingSymbol: {
      fontSize: 23,
      color: colors.primary,
    },
    headingText: {
      marginLeft: 12,
      flex: 1,
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: "800",
      color: colors.text,
    },
    cardSubtitle: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 4,
    },
    options: {
      gap: 10,
    },
    option: {
      minHeight: 76,
      borderRadius: 18,
      paddingHorizontal: 12,
      paddingVertical: 11,
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
    },
    selectedOption: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    optionIcon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surface,
    },
    selectedOptionIcon: {
      backgroundColor: colors.glassStrong,
    },
    optionSymbol: {
      fontSize: 23,
      color: colors.textSecondary,
    },
    selectedOptionSymbol: {
      color: colors.primary,
    },
    optionContent: {
      flex: 1,
      marginLeft: 12,
    },
    optionTitle: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.text,
    },
    optionDescription: {
      fontSize: 10,
      color: colors.textSecondary,
      marginTop: 4,
    },
    radio: {
      width: 21,
      height: 21,
      borderRadius: 11,
      borderWidth: 1.5,
      borderColor: colors.textMuted,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: 8,
    },
    selectedRadio: {
      borderColor: colors.primary,
      borderWidth: 2,
    },
    radioInner: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.primary,
    },
    previewCard: {
      marginTop: 23,
      padding: 16,
      borderRadius: 24,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.glassBorder,
    },
    previewHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 14,
    },
    previewTitle: {
      fontSize: 14,
      fontWeight: "800",
      color: colors.text,
    },
    previewBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 20,
      backgroundColor: colors.primarySoft,
    },
    previewDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.success,
    },
    previewBadgeText: {
      fontSize: 9,
      fontWeight: "800",
      color: colors.primary,
      letterSpacing: 1,
    },
    previewSurface: {
      padding: 17,
      borderRadius: 19,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    previewTopRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
    },
    previewLabel: {
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 2,
      color: colors.primary,
      marginBottom: 9,
    },
    previewMainText: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.text,
      lineHeight: 21,
    },
    previewLogo: {
      width: 38,
      height: 38,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primary,
    },
    previewLogoText: {
      fontSize: 19,
      fontWeight: "900",
      color: colors.white,
    },
    previewBottom: {
      marginTop: 22,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-between",
    },
    previewMetricLabel: {
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 1.2,
      color: colors.textSecondary,
    },
    previewMetric: {
      fontSize: 22,
      fontWeight: "900",
      color: colors.text,
      marginTop: 5,
    },
    previewGrowth: {
      fontSize: 11,
      fontWeight: "800",
      color: colors.success,
      marginBottom: 4,
    },
    footer: {
      textAlign: "center",
      fontSize: 10,
      color: colors.textMuted,
      marginTop: 25,
    },
  });
}
