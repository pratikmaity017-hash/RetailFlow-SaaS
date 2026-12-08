import React from "react";
import { StyleSheet, View } from "react-native";
import { Slot, usePathname } from "expo-router";

import AppTabBar from "../navigation/AppTabBar";
import ProfileMenuHeader from "./ProfileMenuHeader";
import { useAppTheme } from "../../theme/ThemeProvider";

const TAB_ROUTES = ["/dashboard", "/products", "/sales", "/inventory", "/more"];

const HIDDEN_TAB_ROUTES = [
  /^\/products\/[^/]+$/,
  /^\/products\/[^/]+\/variants$/,
];

export default function AppShell() {
  const pathname = usePathname();
  const { colors } = useAppTheme();

  const isHiddenTabRoute = HIDDEN_TAB_ROUTES.some((pattern) =>
    pattern.test(pathname),
  );

  const showTabBar =
    !isHiddenTabRoute &&
    TAB_ROUTES.some(
      (route) => pathname === route || pathname.startsWith(`${route}/`),
    );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ProfileMenuHeader />

      <View style={styles.content}>
        <Slot />
      </View>

      {showTabBar ? <AppTabBar /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
});
