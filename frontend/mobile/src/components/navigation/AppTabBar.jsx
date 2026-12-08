import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppTheme } from "../../theme/ThemeProvider";

const tabs = [
  { label: "Home", route: "/dashboard", icon: "⌂" },
  { label: "Products", route: "/products", icon: "▦" },
  { label: "Sales", route: "/sales", icon: "↗" },
  { label: "Inventory", route: "/inventory", icon: "▤" },
  { label: "More", route: "/more", icon: "•••" },
];

export default function AppTabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();

  const styles = createStyles(colors, isDark);

  return (
    <View
      style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}
    >
      {tabs.map((tab) => {
        const isActive =
          pathname === tab.route ||
          (tab.route !== "/dashboard" && pathname.startsWith(`${tab.route}/`));

        return (
          <Pressable
            key={tab.route}
            accessibilityRole="button"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: isActive }}
            onPress={() => router.replace(tab.route)}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
          >
            <View
              style={[
                styles.iconContainer,
                isActive && styles.activeIconContainer,
              ]}
            >
              <Text style={[styles.icon, isActive && styles.activeIcon]}>
                {tab.icon}
              </Text>
            </View>

            <Text style={[styles.label, isActive && styles.activeLabel]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function createStyles(colors, isDark) {
  return StyleSheet.create({
    container: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-around",
      backgroundColor: colors.glassSurface || colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.glassBorder || colors.border,
      paddingTop: 9,
      paddingHorizontal: 5,
      shadowColor: colors.shadow || colors.primary,
      shadowOffset: { width: 0, height: -5 },
      shadowOpacity: isDark ? 0.18 : 0.05,
      shadowRadius: 12,
      elevation: 12,
    },
    tab: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      minHeight: 48,
    },
    pressed: {
      opacity: 0.65,
    },
    iconContainer: {
      minWidth: 42,
      height: 30,
      borderRadius: 999,
      alignItems: "center",
      justifyContent: "center",
    },
    activeIconContainer: {
      backgroundColor: colors.primarySoft || colors.surface,
    },
    icon: {
      fontSize: 21,
      color: colors.textSecondary,
      fontWeight: "600",
    },
    activeIcon: {
      color: colors.primary,
    },
    label: {
      fontSize: 10,
      color: colors.textSecondary,
      fontWeight: "500",
    },
    activeLabel: {
      color: colors.primary,
      fontWeight: "800",
    },
  });
}
