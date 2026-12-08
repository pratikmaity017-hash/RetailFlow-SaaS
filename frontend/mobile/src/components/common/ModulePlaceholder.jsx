import React from "react";
import { StyleSheet, Text, View } from "react-native";

import theme from "../../theme";

export default function ModulePlaceholder({ title, subtitle, description }) {
  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>RETAILFLOW MOBILE</Text>

      <Text style={styles.title}>{title}</Text>

      <Text style={styles.subtitle}>{subtitle}</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Coming next</Text>
        <Text style={styles.description}>{description}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 28,
    backgroundColor: theme.colors.background,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    color: theme.colors.primary,
    marginBottom: 12,
  },
  title: {
    fontSize: 27,
    fontWeight: "800",
    color: theme.colors.text,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: theme.colors.textSecondary,
    marginTop: 7,
  },
  card: {
    marginTop: 28,
    padding: 20,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: theme.colors.text,
    marginBottom: 8,
  },
  description: {
    fontSize: 13,
    lineHeight: 20,
    color: theme.colors.textSecondary,
  },
});
