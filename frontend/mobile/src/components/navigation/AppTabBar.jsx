import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import theme from "../../theme";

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
            style={styles.tab}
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

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 9,
    paddingHorizontal: 5,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  iconContainer: {
    minWidth: 42,
    height: 30,
    borderRadius: theme.radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  activeIconContainer: {
    backgroundColor: theme.colors.primarySoft,
  },
  icon: {
    fontSize: 21,
    color: theme.colors.textSecondary,
    fontWeight: "600",
  },
  activeIcon: {
    color: theme.colors.primary,
  },
  label: {
    fontSize: 10,
    color: theme.colors.textSecondary,
    fontWeight: "500",
  },
  activeLabel: {
    color: theme.colors.primary,
    fontWeight: "700",
  },
});
