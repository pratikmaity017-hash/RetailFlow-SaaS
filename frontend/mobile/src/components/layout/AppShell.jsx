import React from "react";
import { StyleSheet, View } from "react-native";
import { Slot, usePathname } from "expo-router";

import AppTabBar from "../navigation/AppTabBar";
import theme from "../../theme";

const TAB_ROUTES = ["/dashboard", "/products", "/sales", "/inventory", "/more"];

export default function AppShell() {
  const pathname = usePathname();

  const showTabBar = TAB_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  return (
    <View style={styles.container}>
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
    backgroundColor: theme.colors.background,
  },
  content: {
    flex: 1,
  },
});
