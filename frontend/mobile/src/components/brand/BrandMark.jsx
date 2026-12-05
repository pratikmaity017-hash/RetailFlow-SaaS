import React from "react";
import { View, Text, StyleSheet } from "react-native";

import { useAppTheme } from "../../theme/ThemeProvider";

export default function BrandMark({ size = "large" }) {
  const { colors } = useAppTheme();

  const dimension = size === "small" ? 42 : 56;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.symbol,
          {
            width: dimension,
            height: dimension,
            borderRadius: dimension * 0.28,
            backgroundColor: colors.primary,
          },
        ]}
      >
        <View style={styles.symbolInner}>
          <View style={styles.barOne} />
          <View style={styles.barTwo} />
          <View style={styles.barThree} />
        </View>
      </View>

      <Text style={[styles.name, { color: colors.text }]}>RetailFlow</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  symbol: {
    alignItems: "center",
    justifyContent: "center",
  },
  symbolInner: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
    height: 23,
  },
  barOne: {
    width: 5,
    height: 11,
    borderRadius: 3,
    backgroundColor: "#FFFFFF",
  },
  barTwo: {
    width: 5,
    height: 17,
    borderRadius: 3,
    backgroundColor: "#FFFFFF",
  },
  barThree: {
    width: 5,
    height: 23,
    borderRadius: 3,
    backgroundColor: "#FFFFFF",
  },
  name: {
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: -0.7,
  },
});
