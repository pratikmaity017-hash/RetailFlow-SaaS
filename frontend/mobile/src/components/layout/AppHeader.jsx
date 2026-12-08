import { StyleSheet, Text, View } from "react-native";
import theme from "../../theme";
import { useAppTheme } from "../../theme/ThemeProvider";

export default function AppHeader({ title, subtitle, rightElement }) {
  const { colors } = useAppTheme();

  return (
    <View style={styles.container}>
      <View style={styles.textContainer}>
        <Text
          style={[styles.title, { color: colors.textPrimary || colors.text }]}
        >
          {title}
        </Text>

        {subtitle ? (
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {rightElement ? <View>{rightElement}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: theme.spacing.xl,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontSize: theme.typography.sizes.xxl,
    fontWeight: theme.typography.weights.bold,
  },
  subtitle: {
    fontSize: theme.typography.sizes.sm,
    marginTop: theme.spacing.xs,
  },
});
